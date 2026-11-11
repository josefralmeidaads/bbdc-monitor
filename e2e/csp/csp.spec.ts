import type { Page } from "@playwright/test";
import { expect, test } from "../tests/fixtures.js";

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

  test("detector funciona: <style> injetada é bloqueada e vira violação (teste negativo)", async ({ page }) => {
    await recordViolations(page);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Início");

    await page.evaluate(() => document.head.append(Object.assign(document.createElement("style"), { textContent: "body { outline: 1px solid red; }" })));

    await expect.poll(() => violations(page)).toEqual([expect.stringMatching(/^style-src/)]);
  });
});
