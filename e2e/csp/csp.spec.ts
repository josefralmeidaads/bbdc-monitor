import type { Page } from "@playwright/test";
import { expect, mockLedger, seedTransactions, test } from "../tests/fixtures.js";

/**
 * Ticket 38: o que o celular recebe é o BUILD com CSP estrita (ADR-0012), não o Vite de dev (`'unsafe-inline'`).
 * Este projeto roda contra `vite preview` do build (playwright.csp.config.ts, porta 4181) e falha em qualquer
 * `securitypolicyviolation`, com a diretiva e a origem. Mocks de `tests/fixtures.ts` (a API real não participa).
 */
type Recorder = Window & { __cspViolations: string[] };

async function recordViolations(page: Page): Promise<void> {
  await page.addInitScript(() => {
    (window as unknown as Recorder).__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      (window as unknown as Recorder).__cspViolations.push(`${e.violatedDirective} ← ${e.blockedURI || "inline"} @ ${e.sourceFile}:${e.lineNumber}`);
    });
  });
}
const violations = (page: Page) => page.evaluate(() => (window as unknown as Recorder).__cspViolations);

test.describe("CSP estrita do celular no build (ticket 38)", () => {
  test("o preview manda a CSP estrita, sem 'unsafe-inline' nem 'unsafe-eval'", async ({ page }) => {
    const response = await page.goto("/");
    const csp = response?.headers()["content-security-policy"] ?? "";

    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).not.toMatch(/unsafe-inline|unsafe-eval/);
  });

  test("roteiro da auditoria sem nenhuma violação: Posição → Ordenar → (i) → Detalhes → gráfico → tema → Início", async ({ page }) => {
    await recordViolations(page);

    await page.goto("/posicao");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Posição");
    await page.getByRole("button", { name: /^Ordenar/ }).click();
    await page.keyboard.press("Escape");
    for (const name of ["Como o total é calculado", /Como o resultado do dia é calculado|Por que o resultado do dia não aparece/]) {
      await page.getByRole("button", { name }).first().click();
      await page.keyboard.press("Escape");
    }
    await page.getByRole("link", { name: "Detalhes: BBDC3" }).click();
    await expect(page.getByRole("table", { name: /Candles de/ })).toBeVisible();
    await page.getByText("Como ler este gráfico").click();
    await expect(page.getByRole("list", { name: "Como ler o gráfico" })).toBeVisible();

    await page.goto("/configuracoes");
    await page.locator("label", { has: page.getByRole("radio", { name: "Claro" }) }).click();
    await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Início");

    expect(await violations(page)).toEqual([]);
  });

  test("Histórico (ticket 11) sem violação: formulário → conferência → estorno", async ({ page }) => {
    await recordViolations(page);
    await page.route("**/api/v1/transactions/preview", (route) =>
      route.fulfill({
        json: {
          before: { symbol: "BBDC3", quantity: 40, actualTotalCost: "508.40", averageCost: "12.71", realizedPnl: "0.00", incomeReceived: "0.00" },
          after: { symbol: "BBDC3", quantity: 75, actualTotalCost: "982.30", averageCost: "13.10", realizedPnl: "0.00", incomeReceived: "0.00" },
          realizedPnl: null,
          cashEffect: "-473.90",
          cashBefore: "486.56",
          cashAfter: "12.66",
        },
      }),
    );

    const buy35 = { ...seedTransactions.data[0]!, id: "5a1e2b3c-4d5e-4f60-8a7b-9c0d1e2f3a4b", quantity: 35, totalAmount: "473.90", tradeDate: "2026-11-11", cashEffect: "-473.90" };
    await mockLedger(page, { data: [buy35, ...seedTransactions.data], nextCursor: null });

    await page.goto("/historico");
    await page.getByLabel("Pregão").fill("2026-11-11");
    await page.getByLabel("Quantidade de ações").fill("35");
    await page.getByLabel("Valor total pago (com taxas)").fill("473,90");
    await page.getByRole("button", { name: "Conferir antes de registrar" }).click();
    await expect(page.getByRole("table", { name: "Posição antes e depois do lançamento" })).toBeVisible();
    await page.getByRole("button", { name: "Estornar: Compra · 35 BBDC3F" }).click();
    await expect(page.getByLabel("Motivo do estorno")).toBeVisible();

    expect(await violations(page)).toEqual([]);
  });

  test("detector funciona: <style> injetada é bloqueada e vira violação (teste negativo)", async ({ page }) => {
    await recordViolations(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Início");

    await page.evaluate(() => document.head.append(Object.assign(document.createElement("style"), { textContent: "body { outline: 1px solid red; }" })));

    await expect.poll(() => violations(page)).toEqual([expect.stringMatching(/^style-src/)]);
  });
});
