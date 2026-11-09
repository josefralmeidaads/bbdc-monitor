import type { HealthResponse } from "@bbdc/contracts";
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
  },
};

export async function setStoredTheme(page: Page, theme: "dark" | "light" | "system"): Promise<void> {
  await page.addInitScript((value) => window.localStorage.setItem("bbdc.theme", value), theme);
}

export const test = base.extend({
  page: async ({ page }, use) => {
    await page.route("**/api/v1/health", (route) => route.fulfill({ json: health }));
    await use(page);
  },
});

export { expect } from "@playwright/test";
