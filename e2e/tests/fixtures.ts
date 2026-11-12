import {
  barsResponseSchema,
  cashLedgerListSchema,
  portfolioResponseSchema,
  sessionResponseSchema,
  transactionListSchema,
  type BarsResponse,
  type HealthResponse,
  type PortfolioResponse,
  type SessionResponse,
  type TransactionList,
} from "@bbdc/contracts";
import { test as base, type Page } from "@playwright/test";

export const routes = [
  { path: "/", title: "Início" },
  { path: "/posicao", title: "Posição" },
  { path: "/ativo", title: "Ativo BBDC3" },
  { path: "/plano", title: "Plano e alertas" },
  { path: "/noticias", title: "Notícias" },
  { path: "/historico", title: "Histórico" },
  { path: "/configuracoes", title: "Configurações" },
  { path: "/mais", title: "Mais" },
] as const;

// Dado sintético: a API real não participa do E2E da UI (spec 090).
const health: HealthResponse = {
  status: "ok",
  checkedAt: "2026-11-09T21:00:00.000Z",
  checks: {
    database: { status: "up", latencyMs: 3, message: null },
    worker: { lastHeartbeatAt: "2026-11-09T20:59:30.000Z" },
    quotes: { realtime: { status: "succeeded", at: "2026-11-09T13:00:01.000Z", message: null } },
  },
};

/** Health com o MT5 fora do ar (terminal fechado ou deslogado). */
export const healthMt5Down: HealthResponse = {
  ...health,
  checks: {
    ...health.checks,
    quotes: {
      realtime: { status: "failed", at: "2026-11-09T20:00:05.000Z", message: "MT5 sem resposta (terminal fechado, deslogado ou ponte desligada): a tela mostra a última cotação gravada." },
    },
  },
};

const testSource = { name: "FAKE", plan: null, declaredDelaySeconds: null, termsUrl: null } as const;

/** Carteira do seed com cotação do FakeProvider a R$ 13,28 (valores da tabela DR-19). Validada pelo contrato real. */
export const portfolioWithQuote: PortfolioResponse = portfolioResponseSchema.parse({
  holdings: [
    {
      symbol: "BBDC3",
      quantity: 40,
      actualTotalCost: "508.40",
      averageCost: "12.71",
      realizedPnl: "0.00",
      incomeReceived: "0.00",
      mark: {
        quoteId: "3f1c2a4e-8b7d-4c1a-9e2f-0a1b2c3d4e5f",
        price: "13.28",
        marketTimestamp: "2026-11-09T14:30:00.000Z",
        receivedAt: "2026-11-09T14:30:00.000Z",
        quoteAgeSeconds: 25_200, // 7 h antes do servedAt
        dataQuality: "DESATUALIZADO", // 18h30 em SP, negócio do meio do pregão
        isRealtimeVerified: false,
        source: testSource,
      },
      marketValue: "531.20",
      grossPnl: "22.80",
      grossPnlPct: "4.48",
      // CA do ticket 13: 13,28 contra o fechamento anterior 13,03 ⇒ R$ 10,00 (+1,92%, base 521,20).
      day: { sessionDate: "2026-11-09", quantity: 40, reference: "13.03", dayResult: "10.00", dayPct: "1.92" },
    },
  ],
  cash: { unappliedBalance: "486.56", budget: "1000.00", reconciledAt: "2026-11-09T16:02:00.000Z" },
  recommendation: null,
  disclaimer: "Apoio à decisão. Não é recomendação profissional nem ordem de negociação.",
  servedAt: "2026-11-09T21:30:00.000Z",
});

/** Cotação manual da captura da XP de 09/11/2026 16:39 (13,42 ⇒ 536,80 / 28,40 / 5,59%), servida às 16:40. */
export const portfolioWithManualQuote: PortfolioResponse = portfolioResponseSchema.parse({
  ...portfolioWithQuote,
  holdings: [
    {
      ...portfolioWithQuote.holdings[0],
      mark: {
        quoteId: "7a2b9c1d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
        price: "13.42",
        marketTimestamp: "2026-11-09T19:39:00.000Z",
        receivedAt: "2026-11-09T19:40:00.000Z",
        quoteAgeSeconds: 60,
        dataQuality: "ATRASADO",
        isRealtimeVerified: false,
        source: { name: "MANUAL", plan: null, declaredDelaySeconds: null, termsUrl: null },
      },
      marketValue: "536.80",
      grossPnl: "28.40",
      grossPnlPct: "5.59",
      day: { sessionDate: "2026-11-09", quantity: 40, reference: "13.03", dayResult: "15.60", dayPct: "2.99" },
    },
  ],
  servedAt: "2026-11-09T19:40:00.000Z",
});

/** Tick do MT5 da corretora (ADR-0010): captura XP 17:19 a R$ 13,40, recebido 2 s depois. */
export const portfolioWithMt5Quote: PortfolioResponse = portfolioResponseSchema.parse({
  ...portfolioWithManualQuote,
  holdings: [
    {
      ...portfolioWithManualQuote.holdings[0],
      mark: {
        quoteId: "9c8b7a6f-5e4d-4c3b-8a2f-1e0d9c8b7a6f",
        price: "13.40",
        marketTimestamp: "2026-11-09T20:19:39.000Z",
        receivedAt: "2026-11-09T20:19:41.000Z",
        quoteAgeSeconds: 2,
        dataQuality: "ATRASADO",
        isRealtimeVerified: false,
        source: { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null },
      },
      marketValue: "536.00",
      grossPnl: "27.60",
      grossPnlPct: "5.43",
      day: { sessionDate: "2026-11-09", quantity: 40, reference: "13.03", dayResult: "14.80", dayPct: "2.84" },
    },
  ],
  servedAt: "2026-11-09T20:19:41.000Z",
});

/**
 * Cenário do print do app XP (10/11/2026 14:27), usado só para validar a tela Posição: 40 × 13,27 = 530,80;
 * resultado total +22,40 (+4,41% sobre 508,40); dia −6,00 contra 13,42 (−1,12% pela base DR-07; a XP mostra −1,18%).
 */
export const portfolioLikeXpPrint: PortfolioResponse = portfolioResponseSchema.parse({
  ...portfolioWithMt5Quote,
  holdings: [
    {
      ...portfolioWithMt5Quote.holdings[0],
      mark: {
        quoteId: "1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e",
        price: "13.27",
        marketTimestamp: "2026-11-10T17:27:00.000Z",
        receivedAt: "2026-11-10T17:27:02.000Z",
        quoteAgeSeconds: 2,
        dataQuality: "ATRASADO",
        isRealtimeVerified: false,
        source: { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null },
      },
      marketValue: "530.80",
      grossPnl: "22.40",
      grossPnlPct: "4.41",
      day: { sessionDate: "2026-11-10", quantity: 40, reference: "13.42", dayResult: "-6.00", dayPct: "-1.12" },
    },
  ],
  servedAt: "2026-11-10T17:27:02.000Z",
});

export async function mockHealth(page: Page, body: HealthResponse): Promise<void> {
  await page.route("**/api/v1/health", (route) => route.fulfill({ json: body }));
}

/** Mesma carteira sem nenhuma cotação utilizável. */
export const portfolioWithoutQuote: PortfolioResponse = portfolioResponseSchema.parse({
  ...portfolioWithQuote,
  holdings: [{ ...portfolioWithQuote.holdings[0]!, mark: null, marketValue: null, grossPnl: null, grossPnlPct: null, day: null }],
  recommendation: {
    label: "DADOS_INSUFICIENTES",
    explanation: "Sem cotação válida de BBDC3. Nenhum preço é estimado ou inventado.",
    evaluatedAt: "2026-11-09T21:30:00.000Z",
  },
});

export async function mockPortfolio(page: Page, body: PortfolioResponse): Promise<void> {
  await page.route("**/api/v1/portfolio", (route) => route.fulfill({ json: body }));
}

/** Barras M1 reais do BBDC3 no MT5 em 10/11/2026, agregadas em 5 min (abertura 10:03:58 a 13,48). */
export const barsToday: BarsResponse = barsResponseSchema.parse({
  symbol: "BBDC3",
  market: "LOTE_PADRAO",
  timeframe: "5m",
  range: "1D",
  source: { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null },
  bars: [
    { start: "2026-11-10T13:00:00.000Z", open: "13.48", high: "13.54", low: "13.48", close: "13.54", volume: "40700" },
    { start: "2026-11-10T13:05:00.000Z", open: "13.55", high: "13.60", low: "13.55", close: "13.59", volume: "31100" },
    { start: "2026-11-10T13:10:00.000Z", open: "13.59", high: "13.63", low: "13.57", close: "13.58", volume: "52000" },
    { start: "2026-11-10T13:15:00.000Z", open: "13.58", high: "13.58", low: "13.52", close: "13.55", volume: "38000" },
  ],
  lastBarAt: "2026-11-10T13:19:00.000Z",
  quote: {
    last: "13.55",
    previousClose: "13.42",
    changePct: "0.97",
    lastTrade: { price: "13.55", marketTimestamp: "2026-11-10T13:19:42.000Z", quoteAgeSeconds: 18, dataQuality: "ATRASADO" },
    // Resumo do dia dos 4 candles acima: abertura 13,48 · máxima 13,63 · mínima 13,48 · último 13,55 (ticket 40).
    // Volume 40.700 + 31.100 + 52.000 + 38.000 = 161.800; financeiro ≈ 551.078 + 422.649 + 706.160 + 514.900 = 2.194.787,00.
    session: { date: "2026-11-10", previousClose: "13.42", deals: "8151", open: "13.48", high: "13.63", low: "13.48", close: "13.55", volume: "161800", turnoverEstimate: "2194787.00" },
  },
  // 40 × (13,55 − 13,42) = R$ 5,20; 5,20 ÷ 536,80 = 0,97% (DR-07).
  position: { quantity: 40, reference: "13.42", dayResult: "5.20", dayPct: "0.97", sessionDate: "2026-11-10" },
  servedAt: "2026-11-10T13:20:00.000Z",
});

export const barsEmpty: BarsResponse = barsResponseSchema.parse({ ...barsToday, source: null, bars: [], lastBarAt: null, quote: null, position: null });

export async function mockBars(page: Page, body: BarsResponse): Promise<void> {
  await page.route("**/api/v1/bars**", (route) => {
    const url = new URL(route.request().url());
    const timeframe = url.searchParams.get("timeframe") ?? body.timeframe;
    const range = url.searchParams.get("range") ?? body.range;
    // A Lista de ativos pede as duas séries: devolve o símbolo pedido (mesmos números nas duas linhas).
    const symbol = url.searchParams.get("symbol") ?? body.symbol;
    return route.fulfill({ json: { ...body, symbol, market: symbol === "BBDC3F" ? "FRACIONARIO" : "LOTE_PADRAO", timeframe, range } });
  });
}

export async function setStoredTheme(page: Page, theme: "dark" | "light" | "system"): Promise<void> {
  await page.addInitScript((value) => window.localStorage.setItem("bbdc.theme", value), theme);
}

/** Sessão sintética (ticket 19): os testes de tela entram já logados; os de login usam `mockSignedOut`. */
export const sessionOk: SessionResponse = sessionResponseSchema.parse({ csrfToken: "c".repeat(43), expiresAt: "2026-12-10T13:00:00.000Z" });

const unauthorized = { status: 401, contentType: "application/problem+json", json: { type: "about:blank", title: "Sessão necessária", status: 401, detail: "Entre com a senha do BBDC Monitor para ver a carteira.", correlationId: "e2e-0000-0000" } };

/** Sem sessão: a API protegida responde 401 (registrado depois, vence os mocks padrão). */
export async function mockSignedOut(page: Page): Promise<void> {
  for (const url of ["**/api/v1/auth/session", "**/api/v1/portfolio", "**/api/v1/bars**"]) await page.route(url, (route) => route.fulfill(unauthorized));
}

/** Livros sintéticos do Histórico (ticket 11): o lançamento inicial de 40 BBDC3F e o caixa do seed. */
export const seedTransactions: TransactionList = transactionListSchema.parse({
  data: [
    {
      id: "0d3b7a52-5c1e-4f6a-9b2d-1e2f3a4b5c6d",
      type: "BUY",
      symbol: "BBDC3",
      market: "FRACIONARIO",
      executionSymbol: "BBDC3F",
      quantity: 40,
      unitPrice: null,
      fees: null,
      totalAmount: "508.40",
      tradeDate: "2026-11-06",
      executedAt: null,
      note: "Compra inicial no fracionário (BBDC3F); custo total efetivo informado pelo investidor.",
      createdAt: "2026-11-09T19:38:00.593Z",
      cashEffect: null,
      reversal: null,
    },
  ],
  nextCursor: null,
});

export const seedCashLedger = cashLedgerListSchema.parse({
  data: [
    { id: "9669ae5f-efad-438f-91e5-0bbe5b3a69ef", entryType: "BUDGET_SET", amount: "1000.00", reason: "Orçamento de referência do plano.", occurredAt: "2026-11-06T03:00:00.000Z", transactionId: null, reversalId: null },
    { id: "1114f8c7-9ea0-4f95-87d3-370bf4f1ab53", entryType: "OPENING_BALANCE", amount: "491.60", reason: "Saldo não aplicado de referência após a compra inicial.", occurredAt: "2026-11-06T03:00:00.000Z", transactionId: null, reversalId: null },
    { id: "e99f01ca-282a-436f-a68f-896fbaa83257", entryType: "CASH_RECONCILIATION", amount: "-5.04", reason: "Diferença observada na XP em 09/11/2026 — a identificar.", occurredAt: "2026-11-09T16:02:00.000Z", transactionId: null, reversalId: null },
  ],
});

/** GETs do Histórico; as mutações ficam para cada teste (`page.route` registrado depois vence). */
export async function mockLedger(page: Page, transactions: TransactionList = seedTransactions): Promise<void> {
  await page.route("**/api/v1/transactions?**", (route) => (route.request().method() === "GET" ? route.fulfill({ json: transactions }) : route.fallback()));
  await page.route("**/api/v1/cash-ledger", (route) => route.fulfill({ json: seedCashLedger }));
  await page.route("**/api/v1/audit-logs**", (route) => route.fulfill({ json: { data: [] } }));
}

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("**/api/v1/auth/session", (route) => route.fulfill({ json: sessionOk }));
    await page.route("**/api/v1/health", (route) => route.fulfill({ json: health }));
    await mockPortfolio(page, portfolioWithQuote);
    await mockBars(page, barsToday);
    await mockLedger(page);
    await use(page);
  },
});

export { expect } from "@playwright/test";
