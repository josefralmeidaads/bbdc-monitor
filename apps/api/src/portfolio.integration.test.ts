import { portfolioResponseSchema } from "@bbdc/contracts";
import { prepareTestDatabase, type Database } from "@bbdc/database";
import { parseManualQuote, type PriceBar } from "@bbdc/domain";
import { FakeProvider, fakeQuote } from "@bbdc/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { signIn, testDatabaseUrl } from "./test-support.js";

const NOW = new Date("2026-11-09T21:30:00.000Z");

/** Coleta pelo FakeProvider e persiste o snapshot, como o worker faz com o MT5. */
async function collect(database: Database, provider: FakeProvider): Promise<void> {
  const result = await provider.getQuotes(["BBDC3", "BBDC3F"]);
  if (!result.ok) throw new Error(`FakeProvider falhou: ${result.error.code}`);
  for (const quote of result.quotes) await database.saveQuoteSnapshot(quote);
}

/** Estes testes usam a fonte FAKE de propósito; fora de dev/teste ela não marca a posição. */
async function getPortfolio(database: Database, { allowFakeQuotes = true }: { allowFakeQuotes?: boolean } = {}) {
  const app = await buildApp({ database, now: () => NOW, allowFakeQuotes });
  const cookie = await signIn(app, database);
  const response = await app.inject({ method: "GET", url: "/api/v1/portfolio", headers: { cookie } });
  await app.close();
  return response;
}

describe("GET /api/v1/portfolio", () => {
  let database: Database;

  beforeEach(async () => {
    database = await prepareTestDatabase(testDatabaseUrl());
    await database.seedInitialPortfolio();
  });

  afterEach(async () => {
    await database?.close();
  });

  // Esperados: CA do ticket 06 / tabela DR-19 (literais). Cada cotação é mais nova que a anterior.
  it.each([
    // Idade = servedAt (21:30Z) − horário do negócio: 8 h, 7 h 30, 7 h.
    { price: "13.10", at: "2026-11-09T13:30:00.000Z", ageSeconds: 28_800, marketValue: "524.00", grossPnl: "15.60", grossPnlPct: "3.07" },
    { price: "13.03", at: "2026-11-09T14:00:00.000Z", ageSeconds: 27_000, marketValue: "521.20", grossPnl: "12.80", grossPnlPct: "2.52" },
    { price: "13.28", at: "2026-11-09T14:30:00.000Z", ageSeconds: 25_200, marketValue: "531.20", grossPnl: "22.80", grossPnlPct: "4.48" },
  ])("cotação de teste $price ⇒ posição $marketValue e P&L $grossPnl ($grossPnlPct%)", async (row) => {
    await collect(database, new FakeProvider({ quotes: [fakeQuote({ price: row.price, marketTimestamp: new Date(row.at) })] }));

    const response = await getPortfolio(database);

    expect(response.statusCode).toBe(200);
    const body = portfolioResponseSchema.parse(response.json());
    expect(body.holdings).toEqual([
      {
        symbol: "BBDC3",
        quantity: 40,
        actualTotalCost: "508.40",
        averageCost: "12.71",
        realizedPnl: "0.00",
        incomeReceived: "0.00",
        mark: {
          quoteId: expect.any(String) as string,
          price: row.price,
          marketTimestamp: row.at,
          receivedAt: row.at,
          quoteAgeSeconds: row.ageSeconds,
          // 18h30 em São Paulo (fechado), negócio do meio do pregão ⇒ não é o último fechamento.
          dataQuality: "DESATUALIZADO",
          isRealtimeVerified: false,
          source: { name: "FAKE", plan: null, declaredDelaySeconds: null, termsUrl: null },
        },
        marketValue: row.marketValue,
        grossPnl: row.grossPnl,
        grossPnlPct: row.grossPnlPct,
        day: null, // nenhuma barra do pregão anterior gravada
      },
    ]);
    expect(body.recommendation).toBeNull(); // plano ainda não avaliado (ticket 14)
  });

  it("caixa vem do livro de caixa: orçamento R$ 1.000,00 e saldo R$ 486,56 após a reconciliação de −R$ 5,04", async () => {
    const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

    expect(body.cash).toEqual({ unappliedBalance: "486.56", budget: "1000.00", reconciledAt: "2026-11-09T16:02:00.000Z" });
  });

  it("sem cotação ⇒ DADOS_INSUFICIENTES e valor/P&L nulos (a UI mostra “—”)", async () => {
    const response = await getPortfolio(database);

    const body = portfolioResponseSchema.parse(response.json());
    expect(body.holdings[0]).toMatchObject({ quantity: 40, mark: null, marketValue: null, grossPnl: null, grossPnlPct: null });
    expect(body.recommendation).toEqual({
      label: "DADOS_INSUFICIENTES",
      explanation: "Sem cotação válida de BBDC3. Nenhum preço é estimado ou inventado.",
      evaluatedAt: NOW.toISOString(),
    });
    expect(body.disclaimer).toMatch(/não é recomendação profissional nem ordem/i);
  });

  it("cotação sem horário do negócio não marca a posição (NÃO INFORMADO ⇒ inutilizável)", async () => {
    await collect(database, new FakeProvider({ quotes: [fakeQuote({ price: "13.28", marketTimestamp: null, receivedAt: NOW })] }));

    const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

    expect(body.holdings[0]?.mark).toBeNull();
    expect(body.recommendation?.label).toBe("DADOS_INSUFICIENTES");
  });

  it("vale a mais recente por horário do negócio, não por horário da coleta", async () => {
    await collect(database, new FakeProvider({ quotes: [fakeQuote({ price: "13.28", marketTimestamp: new Date("2026-11-09T14:30:00.000Z") })] }));
    // Chega depois, mas se refere a um negócio anterior (fora de ordem): não substitui o elegível.
    await collect(
      database,
      new FakeProvider({
        quotes: [fakeQuote({ price: "13.03", marketTimestamp: new Date("2026-11-09T14:00:00.000Z"), receivedAt: new Date("2026-11-09T15:00:00.000Z") })],
      }),
    );

    const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

    expect(body.holdings[0]?.mark?.price).toBe("13.28");
  });

  it("o fracionário (BBDC3F) não marca a posição (ADR-0006 §4)", async () => {
    const at = new Date("2026-11-09T14:30:00.000Z");
    await collect(database, new FakeProvider({ quotes: [fakeQuote({ symbol: "BBDC3F", market: "FRACIONARIO", price: "13.50", marketTimestamp: at })] }));

    const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

    expect(body.holdings[0]?.mark).toBeNull();
  });

  it("cotação manual (13,42 informado às 16:39) marca a posição com fonte MANUAL — captura XP de 09/11/2026", async () => {
    const manual = parseManualQuote({ price: "13,42", observedAt: "09/11/2026 16:39" }, new Date("2026-11-09T19:40:00.000Z"));
    if (!manual.ok) throw new Error(manual.error);
    await database.saveQuoteSnapshot(manual.quote);

    const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

    expect(body.holdings[0]).toMatchObject({ marketValue: "536.80", grossPnl: "28.40", grossPnlPct: "5.59" });
    expect(body.holdings[0]?.mark).toMatchObject({ price: "13.42", marketTimestamp: "2026-11-09T19:39:00.000Z", quoteAgeSeconds: 6_660 });
    expect(body.holdings[0]?.mark?.source.name).toBe("MANUAL");
  });

  it("fonte FAKE nunca marca a posição fora de dev/teste, mesmo sendo a mais recente (ticket 09)", async () => {
    const mt5 = { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null } as const;
    await database.saveQuoteSnapshot({ ...fakeQuote({ price: "13.42", marketTimestamp: new Date("2026-11-09T20:59:00.000Z") }), source: mt5 });
    await collect(database, new FakeProvider({ quotes: [fakeQuote({ price: "99.00", marketTimestamp: new Date("2026-11-09T21:10:00.000Z") })] }));

    const body = portfolioResponseSchema.parse((await getPortfolio(database, { allowFakeQuotes: false })).json());

    expect(body.holdings[0]).toMatchObject({ marketValue: "536.80", grossPnl: "28.40" });
    // 17h59 em São Paulo, depois do início do call de fechamento ⇒ último fechamento (spec 040).
    expect(body.holdings[0]?.mark).toMatchObject({ price: "13.42", dataQuality: "ULTIMO_FECHAMENTO", source: mt5 });
  });

  it("snapshot antigo da brapi nunca marca a posição, mesmo com horário mais novo que o do MT5 (10/11/2026)", async () => {
    // Medido em 10/11: a brapi carimbou 10:14:30 num 13,42 velho enquanto o MT5 já negociava 13,55 desde 10:03:58.
    const mt5 = { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null } as const;
    const brapi = { name: "BRAPI", plan: "FREE", declaredDelaySeconds: 1800, termsUrl: "https://brapi.dev/pricing" } as const;
    await database.saveQuoteSnapshot({ ...fakeQuote({ price: "13.55", marketTimestamp: new Date("2026-11-09T20:14:20.000Z") }), source: mt5 });
    await database.saveQuoteSnapshot({ ...fakeQuote({ price: "13.42", marketTimestamp: new Date("2026-11-09T20:14:30.000Z") }), source: brapi });

    const body = portfolioResponseSchema.parse((await getPortfolio(database, { allowFakeQuotes: false })).json());

    expect(body.holdings[0]?.mark).toMatchObject({ price: "13.55", source: mt5 });
    expect(body.holdings[0]).toMatchObject({ marketValue: "542.00", grossPnl: "33.60" });
  });

  it("cotação do MT5 (migration AddMt5QuoteSource) marca a posição como a mais recente", async () => {
    const mt5 = { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null } as const;
    await database.saveQuoteSnapshot({ ...fakeQuote({ price: "13.40", marketTimestamp: new Date("2026-11-09T20:19:39.000Z") }), source: mt5 });

    const body = portfolioResponseSchema.parse((await getPortfolio(database, { allowFakeQuotes: false })).json());

    expect(body.holdings[0]).toMatchObject({ marketValue: "536.00", grossPnl: "27.60", grossPnlPct: "5.43" }); // captura XP 17:19
    expect(body.holdings[0]?.mark?.source).toEqual(mt5);
  });

  it("só FAKE no banco e FAKE desligado ⇒ DADOS_INSUFICIENTES", async () => {
    await collect(database, new FakeProvider({ quotes: [fakeQuote({ price: "13.28", marketTimestamp: new Date("2026-11-09T20:59:00.000Z") })] }));

    const body = portfolioResponseSchema.parse((await getPortfolio(database, { allowFakeQuotes: false })).json());

    expect(body.holdings[0]?.mark).toBeNull();
    expect(body.recommendation?.label).toBe("DADOS_INSUFICIENTES");
  });

  it("seed e coleta são idempotentes: repetir não duplica a posição nem o caixa", async () => {
    const quote = fakeQuote({ price: "13.28", marketTimestamp: new Date("2026-11-09T14:30:00.000Z") });
    await collect(database, new FakeProvider({ quotes: [quote] }));
    await collect(database, new FakeProvider({ quotes: [{ ...quote, price: "99.99" }] })); // mesmo horário: mantém o primeiro

    const second = await database.seedInitialPortfolio();
    const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

    expect(second).toEqual({ inserted: 0, alreadyPresent: 4 });
    expect(body.holdings[0]).toMatchObject({ quantity: 40, actualTotalCost: "508.40", grossPnl: "22.80" });
    expect(body.cash.unappliedBalance).toBe("486.56");
  });

  it("o preço médio da XP (R$ 12,65) não aparece na resposta", async () => {
    await collect(database, new FakeProvider({ quotes: [fakeQuote({ price: "13.28", marketTimestamp: new Date("2026-11-09T14:30:00.000Z") })] }));

    const response = await getPortfolio(database);

    expect(response.body).not.toContain("12.65");
    expect(response.headers["cache-control"]).toBe("no-store");
  });

  describe("resultado do dia (DR-07, tela Posição — ticket 36)", () => {
    const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
    /** Última barra M1 de um pregão (17:54 SP soma o leilão), só o fechamento importa aqui. */
    const closeBar = (date: string, close: string): PriceBar => ({ start: sp(date, "17:54"), open: close, high: close, low: close, close, volume: "1000" });
    const saveClose = (symbol: "BBDC3" | "BBDC3F", date: string, close: string) =>
      database.saveBars({ symbol, market: symbol === "BBDC3" ? "LOTE_PADRAO" : "FRACIONARIO", source: "MT5", bars: [closeBar(date, close)], receivedAt: NOW });

    // Casos independentes (valores conferidos à mão, não recalculados como o código faz):
    // - print do app XP (10/11/2026 14:27): 13,27 contra fechamento anterior 13,42 ⇒ −R$ 6,00; XP mostra −1,18% (base valor aplicado,
    //   6,00 ÷ 508,40); DR-07 usa a base do fechamento anterior: 6,00 ÷ (40 × 13,42 = 536,80) = −1,12%.
    // - captura do ticket 13 (09/11/2026 16:51): 13,43 contra 13,03 ⇒ +R$ 16,00; base 521,20 ⇒ +3,07% (XP: 3,15%).
    it.each([
      { case: "print XP 14:27", price: "13.27", previousClose: "13.42", dayResult: "-6.00", dayPct: "-1.12" },
      { case: "captura 16:51", price: "13.43", previousClose: "13.03", dayResult: "16.00", dayPct: "3.07" },
    ])("$case: $price contra $previousClose ⇒ $dayResult ($dayPct%)", async (row) => {
      await saveClose("BBDC3", "2026-11-06", row.previousClose);
      await saveClose("BBDC3F", "2026-11-06", "13.60"); // fracionário nunca é a base (ADR-0006 §4)
      await collect(database, new FakeProvider({ quotes: [fakeQuote({ price: row.price, marketTimestamp: sp("2026-11-09", "14:27") })] }));

      const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

      expect(body.holdings[0]?.day).toEqual({ sessionDate: "2026-11-09", quantity: 40, reference: row.previousClose, dayResult: row.dayResult, dayPct: row.dayPct });
    });

    it("sem barra do pregão anterior ⇒ `day: null` (nunca zero inventado)", async () => {
      await collect(database, new FakeProvider({ quotes: [fakeQuote({ price: "13.27", marketTimestamp: sp("2026-11-09", "14:27") })] }));

      const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

      expect(body.holdings[0]?.day).toBeNull();
    });

    it("DR-07 v2: no pregão da compra (06/11) a compra entra pelo preço pago: 40 × 12,90 − 508,40 = R$ 7,60 (1,49%)", async () => {
      await saveClose("BBDC3", "2026-11-05", "12.80");
      await collect(database, new FakeProvider({ quotes: [fakeQuote({ price: "12.90", marketTimestamp: sp("2026-11-06", "15:00") })] }));

      const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

      // Sem ações na abertura: base = o que foi pago (508,40); referência 508,40 ÷ 40 = 12,71 (o fechamento de 05/11 não entra).
      expect(body.holdings[0]?.day).toEqual({ sessionDate: "2026-11-06", quantity: 40, reference: "12.71", dayResult: "7.60", dayPct: "1.49" });
    });

    it("sem cotação elegível ⇒ `day: null`", async () => {
      await saveClose("BBDC3", "2026-11-06", "13.42");

      const body = portfolioResponseSchema.parse((await getPortfolio(database)).json());

      expect(body.holdings[0]?.day).toBeNull();
    });
  });
});
