import { portfolioResponseSchema, type HealthResponse, type PortfolioResponse } from "@bbdc/contracts";
import { test as base, type Page } from "@playwright/test";

export const routes = [
  { path: "/", title: "Início" },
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
    quotes: { lastCollection: { status: "succeeded", at: "2026-11-09T20:06:35.000Z", message: null }, realtime: null },
  },
};

/** Health com a coleta parada por falta de token (ticket 09). */
export const healthWithoutToken: HealthResponse = {
  ...health,
  checks: {
    ...health.checks,
    quotes: {
      lastCollection: { status: "failed", at: "2026-11-09T21:00:00.000Z", message: "BRAPI_TOKEN ausente no .env: coleta de cotações desligada." },
      realtime: { status: "failed", at: "2026-11-09T20:00:05.000Z", message: "MT5 sem resposta (terminal fechado, deslogado ou ponte desligada): a brapi segue como reserva." },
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
    },
  ],
  servedAt: "2026-11-09T19:40:00.000Z",
});

/** Cotação real da brapi gravada em 09/11/2026 17:06 (regularMarketTime 17:04:30), atraso declarado ~30 min. */
export const portfolioWithBrapiQuote: PortfolioResponse = portfolioResponseSchema.parse({
  ...portfolioWithManualQuote,
  holdings: [
    {
      ...portfolioWithManualQuote.holdings[0],
      mark: {
        quoteId: "5b6c7d8e-9f0a-4b1c-8d2e-3f4a5b6c7d8e",
        price: "13.42",
        marketTimestamp: "2026-11-09T20:04:30.000Z",
        receivedAt: "2026-11-09T20:06:34.000Z",
        quoteAgeSeconds: 124,
        dataQuality: "ATRASADO",
        isRealtimeVerified: false,
        source: { name: "BRAPI", plan: "FREE", declaredDelaySeconds: 1800, termsUrl: "https://brapi.dev/pricing" },
      },
    },
  ],
  servedAt: "2026-11-09T20:06:34.000Z",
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
    },
  ],
  servedAt: "2026-11-09T20:19:41.000Z",
});

export async function mockHealth(page: Page, body: HealthResponse): Promise<void> {
  await page.route("**/api/v1/health", (route) => route.fulfill({ json: body }));
}

/** Mesma carteira sem nenhuma cotação utilizável. */
export const portfolioWithoutQuote: PortfolioResponse = portfolioResponseSchema.parse({
  ...portfolioWithQuote,
  holdings: [{ ...portfolioWithQuote.holdings[0]!, mark: null, marketValue: null, grossPnl: null, grossPnlPct: null }],
  recommendation: {
    label: "DADOS_INSUFICIENTES",
    explanation: "Sem cotação válida de BBDC3. Nenhum preço é estimado ou inventado.",
    evaluatedAt: "2026-11-09T21:30:00.000Z",
  },
});

export async function mockPortfolio(page: Page, body: PortfolioResponse): Promise<void> {
  await page.route("**/api/v1/portfolio", (route) => route.fulfill({ json: body }));
}

export async function setStoredTheme(page: Page, theme: "dark" | "light" | "system"): Promise<void> {
  await page.addInitScript((value) => window.localStorage.setItem("bbdc.theme", value), theme);
}

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("**/api/v1/health", (route) => route.fulfill({ json: health }));
    await mockPortfolio(page, portfolioWithQuote);
    await use(page);
  },
});

export { expect } from "@playwright/test";
