import {
  auditLogListSchema,
  barsResponseSchema,
  cashLedgerListSchema,
  createTransactionResponseSchema,
  portfolioResponseSchema,
  problemSchema,
  reverseTransactionResponseSchema,
  sessionResponseSchema,
  transactionListSchema,
} from "@bbdc/contracts";
import { prepareTestDatabase, type Database } from "@bbdc/database";
import { hash } from "@node-rs/argon2";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { sessionCookieOf, TEST_PASSWORD, testDatabaseUrl } from "./test-support.js";

// 11/11/2026 10:30 em São Paulo (depois da compra real das 10:05:30).
const NOW = new Date("2026-11-11T13:30:00.000Z");

/** A compra real confirmada pelo investidor: 35 BBDC3F a R$ 13,54 = R$ 473,90 (taxas a conferir pela nota). */
const REAL_BUY = {
  type: "BUY",
  market: "FRACIONARIO",
  quantity: 35,
  unitPrice: "13.54",
  fees: "0.00",
  totalAmount: "473.90",
  tradeDate: "2026-11-11",
  executedAt: "2026-11-11T10:05:30-03:00",
  note: "Compra no fracionário na XP; taxas a conferir pela nota de corretagem.",
} as const;

interface Client {
  app: FastifyInstance;
  headers: { cookie: string; "x-csrf-token": string };
}

async function signedInClient(database: Database): Promise<Client> {
  const app = await buildApp({ database, now: () => NOW });
  await database.setPasswordHash(await hash(TEST_PASSWORD), new Date());
  const login = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { password: TEST_PASSWORD } });
  const { csrfToken } = sessionResponseSchema.parse(login.json());
  return { app, headers: { cookie: sessionCookieOf(login), "x-csrf-token": csrfToken } };
}

const post = (client: Client, url: string, payload: unknown, key?: string) =>
  client.app.inject({ method: "POST", url, payload: payload as object, headers: { ...client.headers, ...(key ? { "idempotency-key": key } : {}) } });
const get = (client: Client, url: string) => client.app.inject({ method: "GET", url, headers: client.headers });

describe("lançamentos (ticket 11) — POST /api/v1/transactions", () => {
  let database: Database;
  let client: Client;

  beforeEach(async () => {
    database = await prepareTestDatabase(testDatabaseUrl());
    await database.seedInitialPortfolio();
    client = await signedInClient(database);
  });

  afterEach(async () => {
    await client?.app.close();
    await database?.close();
  });

  it("compra real de 11/11: 201 com 40→75 ações, custo R$ 982,30, médio R$ 13,10 e caixa R$ 486,56→R$ 12,66 (= XP)", async () => {
    const response = await post(client, "/api/v1/transactions", REAL_BUY, "buy-2026-11-11-35-bbdc3f");

    expect(response.statusCode).toBe(201);
    const body = createTransactionResponseSchema.parse(response.json());
    expect(body.before).toMatchObject({ quantity: 40, actualTotalCost: "508.40", averageCost: "12.71" });
    expect(body.after).toMatchObject({ quantity: 75, actualTotalCost: "982.30", averageCost: "13.10" });
    expect(body).toMatchObject({ cashEffect: "-473.90", cashBefore: "486.56", cashAfter: "12.66", realizedPnl: null });
    expect(body.transaction).toMatchObject({
      type: "BUY",
      symbol: "BBDC3",
      market: "FRACIONARIO",
      executionSymbol: "BBDC3F",
      quantity: 35,
      unitPrice: "13.54",
      fees: "0.00",
      totalAmount: "473.90",
      tradeDate: "2026-11-11",
      executedAt: "2026-11-11T13:05:30.000Z",
      cashEffect: "-473.90",
      reversal: null,
    });

    // A Posição e o caixa saem dos livros: o lançamento inicial continua lá, intacto.
    const portfolio = portfolioResponseSchema.parse((await get(client, "/api/v1/portfolio")).json());
    expect(portfolio.holdings[0]).toMatchObject({ quantity: 75, actualTotalCost: "982.30", averageCost: "13.10" });
    expect(portfolio.cash.unappliedBalance).toBe("12.66");
    const history = transactionListSchema.parse((await get(client, "/api/v1/transactions")).json());
    expect(history.data.map((t) => [t.quantity, t.totalAmount, t.cashEffect])).toEqual([
      [35, "473.90", "-473.90"],
      [40, "508.40", null],
    ]);
    const cash = cashLedgerListSchema.parse((await get(client, "/api/v1/cash-ledger")).json());
    expect(cash.data.at(-1)).toMatchObject({ entryType: "TRANSACTION", amount: "-473.90", transactionId: body.transaction.id });

    // Trilha de auditoria: quem, quando, antes/depois.
    const audit = auditLogListSchema.parse((await get(client, "/api/v1/audit-logs")).json());
    expect(audit.data).toHaveLength(1);
    expect(audit.data[0]).toMatchObject({ action: "TRANSACTION_CREATED", entityType: "transaction", entityId: body.transaction.id });
    expect(audit.data[0]?.actor).toMatch(/^investidor \(sessão [0-9a-f]{8}\)$/);
    expect(audit.data[0]?.before).toMatchObject({ holding: { quantity: 40 }, cash: "486.56" });
    expect(audit.data[0]?.after).toMatchObject({ holding: { quantity: 75, averageCost: "13.10" }, cash: "12.66" });
  });

  it("mesma Idempotency-Key e mesmo corpo ⇒ mesma resposta, um lançamento só; corpo diferente ⇒ 409", async () => {
    const first = await post(client, "/api/v1/transactions", REAL_BUY, "same-key-0001");
    const again = await post(client, "/api/v1/transactions", REAL_BUY, "same-key-0001");
    const other = await post(client, "/api/v1/transactions", { ...REAL_BUY, quantity: 36, totalAmount: "487.44" }, "same-key-0001");

    expect(first.statusCode).toBe(201);
    expect(again.statusCode).toBe(201);
    // Mesmo conteúdo (o jsonb da auditoria pode reordenar as chaves, não os valores).
    expect(createTransactionResponseSchema.parse(again.json())).toEqual(createTransactionResponseSchema.parse(first.json()));
    expect(other.statusCode).toBe(409);
    // Corpo diferente que as regras também recusariam (pregão no futuro): a chave decide primeiro ⇒ 409, não 422.
    const otherInvalid = await post(client, "/api/v1/transactions", { ...REAL_BUY, tradeDate: "2026-11-12", executedAt: null }, "same-key-0001");
    expect(otherInvalid.statusCode).toBe(409);
    const history = transactionListSchema.parse((await get(client, "/api/v1/transactions")).json());
    expect(history.data).toHaveLength(2);
  });

  it("sem Idempotency-Key ⇒ 400; corpo inválido ⇒ 400; nada gravado", async () => {
    expect((await post(client, "/api/v1/transactions", REAL_BUY)).statusCode).toBe(400);
    expect((await post(client, "/api/v1/transactions", { ...REAL_BUY, totalAmount: 473.9 }, "bad-body-0001")).statusCode).toBe(400);
    expect(transactionListSchema.parse((await get(client, "/api/v1/transactions")).json()).data).toHaveLength(1);
  });

  it.each([
    { name: "venda maior que a posição", payload: { type: "SELL", market: "LOTE_PADRAO", quantity: 41, totalAmount: "580.00", tradeDate: "2026-11-11" }, detail: /40/ },
    { name: "total que não fecha com preço e taxas", payload: { ...REAL_BUY, fees: "0.14" }, detail: /474,04/ },
    { name: "pregão no futuro", payload: { ...REAL_BUY, tradeDate: "2026-11-12", executedAt: null }, detail: /futuro/ },
    { name: "horário de execução fora do pregão informado", payload: { ...REAL_BUY, executedAt: "2026-11-10T10:05:30-03:00" }, detail: /pregão/ },
  ])("$name ⇒ 422 em pt-BR e nada gravado", async ({ payload, detail }) => {
    const response = await post(client, "/api/v1/transactions", payload, "rejected-0001");

    expect(response.statusCode).toBe(422);
    expect(response.headers["content-type"]).toContain("application/problem+json");
    expect(problemSchema.parse(response.json()).detail).toMatch(detail);
    expect(transactionListSchema.parse((await get(client, "/api/v1/transactions")).json()).data).toHaveLength(1);
  });

  it("falha no meio da gravação ⇒ rollback: nem lançamento, nem caixa, nem auditoria ficam gravados", async () => {
    const failing = database.writeLedger(async (writer) => {
      await writer.insertTransaction(
        { type: "BUY", symbol: "BBDC3", market: "FRACIONARIO", executionSymbol: "BBDC3F", quantity: 35, unitPrice: "13.54", fees: "0.00", totalAmount: "473.90", tradeDate: "2026-11-11", executedAt: null, note: null, idempotencyKey: "rollback-0001", requestFingerprint: "x" },
        { amount: "-473.90", reason: "teste de rollback", occurredAt: NOW },
      );
      throw new Error("falha simulada antes da auditoria");
    });

    await expect(failing).rejects.toThrow("falha simulada");
    expect((await database.listTransactions()).length).toBe(1);
    expect((await database.listCashEntries()).length).toBe(3);
    expect(await database.listAuditLogs(10)).toEqual([]);
  });

  it("/preview confere sem gravar nada (tela de conferência)", async () => {
    const response = await post(client, "/api/v1/transactions/preview", REAL_BUY);

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ after: { quantity: 75, averageCost: "13.10" }, cashAfter: "12.66" });
    expect(transactionListSchema.parse((await get(client, "/api/v1/transactions")).json()).data).toHaveLength(1);
  });

  it("sem CSRF ⇒ 403; sem sessão ⇒ 401 (nada gravado)", async () => {
    const noCsrf = await client.app.inject({
      method: "POST",
      url: "/api/v1/transactions",
      payload: REAL_BUY,
      headers: { cookie: client.headers.cookie, "idempotency-key": "csrf-test-0001" },
    });
    const noSession = await client.app.inject({ method: "POST", url: "/api/v1/transactions", payload: REAL_BUY, headers: { "idempotency-key": "csrf-test-0002" } });

    expect(noCsrf.statusCode).toBe(403);
    expect(noSession.statusCode).toBe(401);
    expect((await database.listTransactions()).length).toBe(1);
  });
});

describe("estorno (ticket 11, DR-06) — POST /api/v1/transactions/{id}/reversal", () => {
  let database: Database;
  let client: Client;
  let buyId: string;

  beforeEach(async () => {
    database = await prepareTestDatabase(testDatabaseUrl());
    await database.seedInitialPortfolio();
    client = await signedInClient(database);
    buyId = createTransactionResponseSchema.parse((await post(client, "/api/v1/transactions", REAL_BUY, "buy-for-reversal")).json()).transaction.id;
  });

  afterEach(async () => {
    await client?.app.close();
    await database?.close();
  });

  it("estorno com motivo ⇒ 201; volta a 40 / R$ 508,40 / R$ 12,71 e caixa R$ 486,56; o original continua no histórico, marcado", async () => {
    const response = await post(client, `/api/v1/transactions/${buyId}/reversal`, { reason: "Teste: lançado em duplicidade." });

    expect(response.statusCode).toBe(201);
    const body = reverseTransactionResponseSchema.parse(response.json());
    expect(body).toMatchObject({ after: { quantity: 40, actualTotalCost: "508.40", averageCost: "12.71" }, cashEffect: "473.90", cashAfter: "486.56" });

    const portfolio = portfolioResponseSchema.parse((await get(client, "/api/v1/portfolio")).json());
    expect(portfolio.holdings[0]).toMatchObject({ quantity: 40, actualTotalCost: "508.40" });
    expect(portfolio.cash.unappliedBalance).toBe("486.56");
    const history = transactionListSchema.parse((await get(client, "/api/v1/transactions")).json());
    expect(history.data.find((t) => t.id === buyId)?.reversal).toMatchObject({ reason: "Teste: lançado em duplicidade." });
    const cash = cashLedgerListSchema.parse((await get(client, "/api/v1/cash-ledger")).json());
    expect(cash.data.slice(-2).map((e) => [e.entryType, e.amount])).toEqual([
      ["TRANSACTION", "-473.90"],
      ["REVERSAL", "473.90"],
    ]);
    const audit = auditLogListSchema.parse((await get(client, "/api/v1/audit-logs")).json());
    expect(audit.data[0]).toMatchObject({ action: "TRANSACTION_REVERSED", reason: "Teste: lançado em duplicidade." });
  });

  it("linha da posição no gráfico (DR-07 v2) segue o livro: 75 C R$ 0,20 com a compra; estornada, volta a 40 C R$ 4,40", async () => {
    // Fechamento de 10/11 (17:54) = 13,31 e candle de 11/11 10:30 fechando a 13,42 (o momento dos prints).
    const bar = (start: string, close: string) => ({ start: new Date(start), open: close, high: close, low: close, close, volume: "100" });
    await database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", bars: [bar("2026-11-10T20:54:00.000Z", "13.31"), bar("2026-11-11T13:30:00.000Z", "13.42")], receivedAt: NOW });
    const position = async () => barsResponseSchema.parse((await get(client, "/api/v1/bars?symbol=BBDC3&timeframe=1m&range=1D")).json()).position;

    // Com a compra: 75 × 13,42 − 40 × 13,31 − 473,90 = 0,20 (badge da XP “75 C R$ 0,20”); referência 1.006,30 ÷ 75 = 13,42.
    expect(await position()).toEqual({ quantity: 75, reference: "13.42", dayResult: "0.20", dayPct: "0.02", sessionDate: "2026-11-11" });

    expect((await post(client, `/api/v1/transactions/${buyId}/reversal`, { reason: "teste da linha do gráfico" })).statusCode).toBe(201);

    // Sem a compra (estornada): 40 × (13,42 − 13,31) = 4,40 sobre 532,40 = 0,83%; referência = fechamento anterior.
    expect(await position()).toEqual({ quantity: 40, reference: "13.31", dayResult: "4.40", dayPct: "0.83", sessionDate: "2026-11-11" });
  });

  it("estornar de novo ⇒ 409; id inexistente ⇒ 404; sem motivo ⇒ 400", async () => {
    expect((await post(client, `/api/v1/transactions/${buyId}/reversal`, { reason: "primeiro estorno" })).statusCode).toBe(201);
    expect((await post(client, `/api/v1/transactions/${buyId}/reversal`, { reason: "segundo estorno" })).statusCode).toBe(409);
    expect((await post(client, "/api/v1/transactions/7b0f8a55-1d4e-4c41-9a7e-2f5c9d1e3a10/reversal", { reason: "não existe" })).statusCode).toBe(404);
    expect((await post(client, `/api/v1/transactions/${buyId}/reversal`, { reason: " " })).statusCode).toBe(400);
  });

  it("lançamento inicial (sem movimento de caixa) não se estorna: 422 e posição/caixa intactos", async () => {
    const history = transactionListSchema.parse((await get(client, "/api/v1/transactions")).json());
    const seedId = history.data.find((t) => t.cashEffect === null)!.id;

    const response = await post(client, `/api/v1/transactions/${seedId}/reversal`, { reason: "tentativa no inicial" });

    expect(response.statusCode).toBe(422);
    expect(problemSchema.parse(response.json()).detail).toMatch(/caixa/);
    const portfolio = portfolioResponseSchema.parse((await get(client, "/api/v1/portfolio")).json());
    expect(portfolio.holdings[0]).toMatchObject({ quantity: 75, actualTotalCost: "982.30" });
    expect(portfolio.cash.unappliedBalance).toBe("12.66");
  });

  it("estorno que deixaria uma venda posterior sem ações ⇒ 422 e nada muda", async () => {
    const sell = await post(client, "/api/v1/transactions", { type: "SELL", market: "LOTE_PADRAO", quantity: 50, totalAmount: "690.00", tradeDate: "2026-11-11" }, "sell-50-0001");
    expect(sell.statusCode).toBe(201);

    const response = await post(client, `/api/v1/transactions/${buyId}/reversal`, { reason: "tentativa inválida" });

    expect(response.statusCode).toBe(422);
    const portfolio = portfolioResponseSchema.parse((await get(client, "/api/v1/portfolio")).json());
    expect(portfolio.holdings[0]?.quantity).toBe(25);
  });
});
