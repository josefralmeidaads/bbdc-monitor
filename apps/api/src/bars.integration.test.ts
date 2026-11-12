import { barsResponseSchema } from "@bbdc/contracts";
import { prepareTestDatabase, type Database } from "@bbdc/database";
import type { PriceBar } from "@bbdc/domain";
import { fakeQuote } from "@bbdc/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { signIn, testDatabaseUrl } from "./test-support.js";

const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
const m1 = (date: string, time: string, open: string, high: string, low: string, close: string, volume: string): PriceBar => ({
  start: sp(date, time),
  open,
  high,
  low,
  close,
  volume,
});
const NOW = sp("2026-11-10", "10:07");

async function getBars(database: Database, query: string, now = NOW) {
  const app = await buildApp({ database, now: () => now });
  const cookie = await signIn(app, database);
  const response = await app.inject({ method: "GET", url: `/api/v1/bars${query}`, headers: { cookie } });
  await app.close();
  return response;
}

describe("GET /api/v1/bars (ADR-0011)", () => {
  let database: Database;

  beforeEach(async () => {
    database = await prepareTestDatabase(testDatabaseUrl());
  });

  afterEach(async () => {
    await database?.close();
  });

  it("barras M1 do MT5 agregadas em 5 min do último pregão, com fonte e horário da última barra", async () => {
    const save = (bars: PriceBar[]) => database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", bars, receivedAt: NOW });
    await save([m1("2026-11-09", "17:54", "13.41", "13.42", "13.39", "13.42", "691000")]); // pregão anterior: fora do 1D
    await save([
      m1("2026-11-10", "10:03", "13.48", "13.52", "13.48", "13.51", "25800"),
      m1("2026-11-10", "10:04", "13.52", "13.54", "13.52", "13.53", "10000"),
    ]);
    // Barra corrente regravada com mais negócios: atualiza, não duplica.
    await save([m1("2026-11-10", "10:04", "13.52", "13.54", "13.52", "13.54", "14900"), m1("2026-11-10", "10:05", "13.55", "13.59", "13.55", "13.58", "10100")]);

    const response = await getBars(database, "?symbol=BBDC3&timeframe=5m&range=1D");

    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = barsResponseSchema.parse(response.json());
    expect(body).toMatchObject({ symbol: "BBDC3", market: "LOTE_PADRAO", timeframe: "5m", range: "1D", source: { name: "MT5", plan: "CORRETORA" } });
    expect(body.bars).toEqual([
      { start: "2026-11-10T13:00:00.000Z", open: "13.48", high: "13.54", low: "13.48", close: "13.54", volume: "40700" },
      { start: "2026-11-10T13:05:00.000Z", open: "13.55", high: "13.59", low: "13.55", close: "13.58", volume: "10100" },
    ]);
    expect(body.lastBarAt).toBe("2026-11-10T13:05:00.000Z");
    // Cabeçalho como o Home Broker: último 13,58 contra o fechamento do pregão anterior 13,42 ⇒ +1,19%.
    // Resumo do dia como o app da corretora (abertura = 1º negócio do pregão; máx/mín de todo o pregão; fch = último).
    expect(body.quote).toEqual({
      last: "13.58",
      previousClose: "13.42",
      changePct: "1.19",
      lastTrade: null,
      // Volume = 25.800 + 14.900 + 10.100; financeiro ≈ 25.800 × 13,51 + 14.900 × 13,54 + 10.100 × 13,58 = 687.462,00.
      session: { date: "2026-11-10", previousClose: "13.42", deals: null, open: "13.48", high: "13.59", low: "13.48", close: "13.58", volume: "50800", turnoverEstimate: "687462.00" },
    });
  });

  // Caso independente: print do app da corretora em 10/11/2026 19:06 (Resumo: fech. anterior 13,42 · abertura 13,48 ·
  // máxima 13,63 · mínima 13,18; último 13,31 no leilão das 18:05). Barras resumidas: abertura, máxima, mínima e leilão.
  it("resumo do dia do pregão inteiro, mesmo na consulta incremental de 2 s (`since`), e não do último candle", async () => {
    const save = (bars: PriceBar[]) => database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", bars, receivedAt: NOW });
    await save([m1("2026-11-09", "17:54", "13.41", "13.42", "13.39", "13.42", "691000")]);
    await save([
      m1("2026-11-10", "10:03", "13.48", "13.52", "13.48", "13.51", "25800"),
      m1("2026-11-10", "10:20", "13.60", "13.63", "13.59", "13.61", "30000"),
      m1("2026-11-10", "15:08", "13.20", "13.20", "13.18", "13.19", "41000"),
      m1("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700"),
    ]);

    const full = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3&timeframe=1m&range=1D")).json());
    const incremental = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3&timeframe=1m&range=1D&since=2026-11-10T21:05:00.000Z")).json());

    // Volume 25.800 + 30.000 + 41.000 + 964.700; financeiro ≈ 348.558 + 408.300 + 540.790 + 12.840.157 = 14.137.805,00.
    const expected = { date: "2026-11-10", previousClose: "13.42", deals: null, open: "13.48", high: "13.63", low: "13.18", close: "13.31", volume: "1061500", turnoverEstimate: "14137805.00" };
    expect(full.quote?.session).toEqual(expected);
    expect(full.quote?.previousClose).toBe("13.42");
    expect(full.quote?.changePct).toBe("-0.82"); // (13,31 − 13,42) ÷ 13,42; a corretora mostra ▼ 0,82%
    expect(incremental.bars).toHaveLength(1); // o incremento traz só o candle corrente…
    expect(incremental.quote?.session).toEqual(expected); // …mas o resumo continua sendo do dia inteiro
  });

  // Prints do Home Broker de 10/11/2026 21:51: BBDC3 13,31 "0,00%" com Fech. Anterior 13,31; BBDC3F 13,32 "▲0,08%" contra
  // 13,31 (o fechamento do LOTE PADRÃO). Abertura/máx/mín continuam as do dia. Decisão do investidor: igual à corretora.
  it("depois das 21:50 o fechamento do dia vira a referência (0,00%), como a corretora; o resumo do dia mantém o anterior real", async () => {
    const save = (symbol: "BBDC3" | "BBDC3F", bars: PriceBar[]) =>
      database.saveBars({ symbol, market: symbol === "BBDC3" ? "LOTE_PADRAO" : "FRACIONARIO", source: "MT5", bars, receivedAt: NOW });
    await save("BBDC3", [m1("2026-11-09", "17:54", "13.41", "13.42", "13.39", "13.42", "691000")]);
    await save("BBDC3", [m1("2026-11-10", "10:03", "13.48", "13.52", "13.48", "13.51", "25800"), m1("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700")]);
    await save("BBDC3F", [m1("2026-11-10", "10:04", "13.52", "13.52", "13.52", "13.52", "10"), m1("2026-11-10", "18:03", "13.32", "13.32", "13.32", "13.32", "850")]);

    const before = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3&timeframe=1m&range=1D", sp("2026-11-10", "21:47"))).json());
    const standard = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3&timeframe=1m&range=1D", sp("2026-11-10", "21:51"))).json());
    const fractional = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3F&timeframe=1m&range=1D", sp("2026-11-10", "21:51"))).json());

    expect(before.quote).toMatchObject({ previousClose: "13.42", changePct: "-0.82", session: { previousClose: "13.42" } });
    expect(standard.quote).toMatchObject({ last: "13.31", previousClose: "13.31", changePct: "0.00", session: { open: "13.48", previousClose: "13.42" } });
    // (13,32 − 13,31) ÷ 13,31 = 0,075% ⇒ 0,08%
    expect(fractional.quote).toMatchObject({ last: "13.32", previousClose: "13.31", changePct: "0.08", session: { open: "13.52", previousClose: "13.42" } });
  });

  // Ticket 42: a “Qtd. Negociada” da corretora (BBDC3 8.151 e BBDC3F 6.753 em 10/11/2026) = `session_deals` do MT5.
  it("negócios do pregão gravados pelo worker aparecem no resumo do dia de cada série; sem registro, null", async () => {
    const save = (symbol: "BBDC3" | "BBDC3F", bars: PriceBar[]) =>
      database.saveBars({ symbol, market: symbol === "BBDC3" ? "LOTE_PADRAO" : "FRACIONARIO", source: "MT5", bars, receivedAt: NOW });
    await save("BBDC3", [m1("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700")]);
    await save("BBDC3F", [m1("2026-11-10", "18:03", "13.32", "13.32", "13.32", "13.32", "850")]);
    await database.saveSessionDeals({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", sessionDate: "2026-11-10", deals: 8100, receivedAt: NOW });
    await database.saveSessionDeals({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", sessionDate: "2026-11-10", deals: 8151, receivedAt: NOW }); // atualiza, não duplica

    const standard = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3&timeframe=1m&range=1D")).json());
    const fractional = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3F&timeframe=1m&range=1D")).json());

    expect(standard.quote?.session.deals).toBe("8151");
    expect(fractional.quote?.session.deals).toBeNull();
  });

  it("linha da posição como no Home Broker: 40 compradas em 06/11, 13,47 contra 13,42 ⇒ resultado do dia R$ 2,00 (DR-07)", async () => {
    await database.seedInitialPortfolio();
    const save = (bars: PriceBar[]) => database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", bars, receivedAt: NOW });
    await save([m1("2026-11-09", "17:54", "13.41", "13.42", "13.39", "13.42", "691000")]);
    await save([m1("2026-11-10", "11:27", "13.46", "13.47", "13.46", "13.47", "16900")]);

    const body = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3&timeframe=1m&range=1D")).json());

    expect(body.position).toEqual({ quantity: 40, reference: "13.42", dayResult: "2.00", dayPct: "0.37", sessionDate: "2026-11-10" });
  });

  it("BBDC3F (ticket 35): série separada do lote padrão, com a MESMA linha da posição, calculada pelo BBDC3 (ADR-0006 §4)", async () => {
    await database.seedInitialPortfolio();
    const save = (symbol: "BBDC3" | "BBDC3F", bars: PriceBar[]) =>
      database.saveBars({ symbol, market: symbol === "BBDC3" ? "LOTE_PADRAO" : "FRACIONARIO", source: "MT5", bars, receivedAt: NOW });
    await save("BBDC3", [m1("2026-11-09", "17:54", "13.41", "13.42", "13.39", "13.42", "691000")]);
    await save("BBDC3", [m1("2026-11-10", "11:27", "13.46", "13.47", "13.46", "13.47", "16900")]);
    await save("BBDC3F", [m1("2026-11-09", "17:50", "13.40", "13.40", "13.38", "13.40", "120")]);
    await save("BBDC3F", [m1("2026-11-10", "11:25", "13.49", "13.50", "13.49", "13.50", "35")]);

    const fractional = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3F&timeframe=1m&range=1D")).json());
    const standard = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3&timeframe=1m&range=1D")).json());

    expect(fractional).toMatchObject({ symbol: "BBDC3F", market: "FRACIONARIO" });
    expect(fractional.bars).toEqual([{ start: "2026-11-10T14:25:00.000Z", open: "13.49", high: "13.50", low: "13.49", close: "13.50", volume: "35" }]);
    // Preço e resumo são da própria série, mas o FECHAMENTO ANTERIOR é o do lote padrão (13,42), como a corretora e o MT5
    // mostram (10/11/2026: BBDC3F 13,19 ⇒ −1,71% e 13,20 ⇒ −1,64%, ambos contra 13,42): 13,50 contra 13,42 = +0,60%.
    // O último negócio do fracionário no pregão anterior (13,40) nunca é a base. O resultado do dia segue pelo lote padrão.
    expect(fractional.quote).toMatchObject({ last: "13.50", previousClose: "13.42", changePct: "0.60" });
    // Resumo do dia também é da própria série (a corretora mostra abertura 13,52 no BBDC3F e 13,48 no BBDC3).
    expect(fractional.quote?.session).toEqual({ date: "2026-11-10", previousClose: "13.42", deals: null, open: "13.49", high: "13.50", low: "13.49", close: "13.50", volume: "35", turnoverEstimate: "472.50" });
    expect(standard.quote?.session).toEqual({ date: "2026-11-10", previousClose: "13.42", deals: null, open: "13.46", high: "13.47", low: "13.46", close: "13.47", volume: "16900", turnoverEstimate: "227643.00" });
    // 40 × (13,47 − 13,42) = R$ 2,00 nas duas séries (pedido do investidor: mesmos indicadores). Pelo preço do
    // fracionário daria 40 × (13,50 − 13,40) = R$ 4,00 — nunca pode aparecer.
    const expected = { quantity: 40, reference: "13.42", dayResult: "2.00", dayPct: "0.37", sessionDate: "2026-11-10" };
    expect(standard.position).toEqual(expected);
    expect(fractional.position).toEqual(expected);
  });

  it("BBDC3F negociou hoje e o BBDC3 ainda não ⇒ a posição diz de que pregão é (decisão de 12/11: chip com a data)", async () => {
    // 11/11/2026: o 1º negócio do BBDC3F foi 10:02 e o do BBDC3 só 10:08. Nesse intervalo o resumo do gráfico do BBDC3F já é
    // de 11/11, mas a posição (sempre pelo lote padrão) ainda é o resultado de 10/11 — e precisa dizer isso.
    await database.seedInitialPortfolio();
    const save = (symbol: "BBDC3" | "BBDC3F", bars: PriceBar[]) =>
      database.saveBars({ symbol, market: symbol === "BBDC3" ? "LOTE_PADRAO" : "FRACIONARIO", source: "MT5", bars, receivedAt: NOW });
    await save("BBDC3", [m1("2026-11-09", "17:54", "13.41", "13.42", "13.39", "13.42", "691000")]);
    await save("BBDC3", [m1("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "972000")]);
    await save("BBDC3F", [m1("2026-11-11", "10:02", "13.30", "13.30", "13.30", "13.30", "100")]);

    const fractional = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3F&timeframe=1m&range=1D")).json());

    expect(fractional.quote?.session.date).toBe("2026-11-11");
    // 40 × (13,31 − 13,42) = −4,40 sobre 536,80 = −0,82%: resultado do pregão de 10/11, com a data dele.
    expect(fractional.position).toEqual({ quantity: 40, reference: "13.42", dayResult: "-4.40", dayPct: "-0.82", sessionDate: "2026-11-10" });
  });

  it("since ⇒ só os candles a partir do que contém esse instante (a tela busca a cada 2 s só o incremento)", async () => {
    await database.saveBars({
      symbol: "BBDC3",
      market: "LOTE_PADRAO",
      source: "MT5",
      bars: [
        m1("2026-11-10", "10:03", "13.48", "13.52", "13.48", "13.51", "25800"),
        m1("2026-11-10", "10:04", "13.52", "13.54", "13.52", "13.53", "10000"),
        m1("2026-11-10", "10:05", "13.55", "13.59", "13.55", "13.58", "10100"),
        m1("2026-11-10", "10:06", "13.58", "13.60", "13.57", "13.57", "2000"),
      ],
      receivedAt: NOW,
    });

    const m1Body = barsResponseSchema.parse((await getBars(database, "?timeframe=1m&range=1D&since=2026-11-10T13:05:00.000Z")).json());
    expect(m1Body.bars.map((b) => b.start)).toEqual(["2026-11-10T13:05:00.000Z", "2026-11-10T13:06:00.000Z"]);
    expect(m1Body.quote?.last).toBe("13.57");

    // 5 min: "since" no meio do candle de 10:05 devolve esse candle inteiro (10:05 + 10:06), não um pedaço.
    const m5Body = barsResponseSchema.parse((await getBars(database, "?timeframe=5m&range=1D&since=2026-11-10T13:06:00.000Z")).json());
    expect(m5Body.bars).toEqual([{ start: "2026-11-10T13:05:00.000Z", open: "13.55", high: "13.60", low: "13.55", close: "13.57", volume: "12100" }]);
  });

  it("cabeçalho com procedência do último negócio do MT5: horário, idade e qualidade (nunca “ao vivo”; MANUAL não entra)", async () => {
    const mt5 = { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null } as const;
    const manual = { name: "MANUAL", plan: null, declaredDelaySeconds: null, termsUrl: null } as const;
    await database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", bars: [m1("2026-11-10", "10:06", "13.57", "13.58", "13.57", "13.58", "900")], receivedAt: NOW });
    await database.saveQuoteSnapshot({ ...fakeQuote({ price: "13.58", marketTimestamp: new Date("2026-11-10T13:06:57.000Z") }), source: mt5 });
    await database.saveQuoteSnapshot({ ...fakeQuote({ price: "99.00", marketTimestamp: new Date("2026-11-10T13:06:59.000Z") }), source: manual });

    const body = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3&timeframe=1m&range=1D")).json());

    // 10:07:00 − 10:06:57 = 3 s, pregão aberto, sem atraso declarado ⇒ ATRASADO (spec 040).
    expect(body.quote?.lastTrade).toEqual({ price: "13.58", marketTimestamp: "2026-11-10T13:06:57.000Z", quoteAgeSeconds: 3, dataQuality: "ATRASADO" });
  });

  it("sem carteira ⇒ sem linha da posição", async () => {
    await database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", bars: [m1("2026-11-09", "17:54", "13.41", "13.42", "13.39", "13.42", "691000")], receivedAt: NOW });
    await database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", bars: [m1("2026-11-10", "11:27", "13.46", "13.47", "13.46", "13.47", "16900")], receivedAt: NOW });

    const body = barsResponseSchema.parse((await getBars(database, "?symbol=BBDC3&timeframe=1m&range=1D")).json());

    expect(body.position).toBeNull();
  });

  it("sem barras ⇒ lista vazia e lastBarAt nulo (nunca inventa candle)", async () => {
    const body = barsResponseSchema.parse((await getBars(database, "")).json());

    expect(body).toMatchObject({ symbol: "BBDC3", timeframe: "5m", range: "1D", bars: [], lastBarAt: null, source: null, quote: null });
  });

  it.each([["?timeframe=2m"], ["?range=10Y"], ["?symbol=PETR4"], ["?timeframe=1m&range=6M"], ["?since=ontem"]])("parâmetro inválido %s ⇒ 400 problem+json", async (query) => {
    const response = await getBars(database, query);

    expect(response.statusCode).toBe(400);
    expect(response.headers["content-type"]).toContain("application/problem+json");
  });
});
