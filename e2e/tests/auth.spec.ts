import AxeBuilder from "@axe-core/playwright";
import { expect, mockSignedOut, sessionOk, test } from "./fixtures.js";

// Ticket 19: login single-user. Dados sintéticos; a senha daqui nunca é a do investidor.
test.describe("login single-user", () => {
  test("sem sessão: só a tela de login — sem navegação e sem pedir a carteira", async ({ page }) => {
    const asked: string[] = [];
    page.on("request", (r) => /\/api\/v1\/(portfolio|bars)/.test(r.url()) && asked.push(r.url()));
    await mockSignedOut(page);
    await page.goto("/");

    await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible();
    await expect(page).toHaveTitle("Entrar · JFA · BBDC Monitor");
    await expect(page.getByLabel("Senha do BBDC Monitor")).toHaveAttribute("type", "password");
    await expect(page.getByText("Nunca a senha da XP.")).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Navegação principal" })).toHaveCount(0);
    await expect(page.getByLabel(/xp|conta|cpf|usu[aá]rio/i)).toHaveCount(0);
    expect(asked).toEqual([]);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });

  test("senha errada: mensagem genérica do servidor, sem dizer o motivo", async ({ page }) => {
    await mockSignedOut(page);
    await page.route("**/api/v1/auth/login", (route) =>
      route.fulfill({ status: 401, contentType: "application/problem+json", json: { type: "about:blank", title: "Não foi possível entrar", status: 401, detail: "Senha incorreta ou acesso pausado. Tente de novo.", correlationId: "e2e-0000-0001" } }),
    );
    await page.goto("/");

    await page.getByLabel("Senha do BBDC Monitor").fill("errada-errada");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByRole("alert")).toContainText("Senha incorreta ou acesso pausado. Tente de novo.");
    await expect(page.getByLabel("Senha do BBDC Monitor")).toHaveAttribute("aria-invalid", "true");
  });

  test("senha certa: manda só a senha, em JSON, e abre o Início; nada de token no localStorage", async ({ page }) => {
    // Antes do login a sessão responde 401; depois, a sessão sintética (os outros mocks padrão seguem valendo).
    let signedIn = false;
    let body: unknown = null;
    await page.route("**/api/v1/auth/session", (route) =>
      signedIn ? route.fulfill({ json: sessionOk }) : route.fulfill({ status: 401, contentType: "application/problem+json", json: { type: "about:blank", title: "Sessão necessária", status: 401, detail: "Entre.", correlationId: "e2e-0000-0002" } }),
    );
    await page.route("**/api/v1/auth/login", async (route) => {
      body = route.request().postDataJSON();
      expect(route.request().headers()["content-type"]).toBe("application/json");
      signedIn = true;
      await route.fulfill({ json: sessionOk });
    });
    await page.goto("/");

    await page.getByLabel("Senha do BBDC Monitor").fill("senha-de-teste-123");
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();
    expect(body).toEqual({ password: "senha-de-teste-123" });
    const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== "bbdc.theme"));
    expect(stored).toEqual([]);
  });

  test("sair deste aparelho: manda o CSRF da sessão e volta ao login", async ({ page }) => {
    let csrf: string | undefined;
    await page.route("**/api/v1/auth/logout", async (route) => {
      csrf = route.request().headers()["x-csrf-token"];
      await mockSignedOut(page);
      await route.fulfill({ status: 204 });
    });
    await page.goto("/configuracoes");

    await page.getByRole("button", { name: "Sair deste aparelho" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible();
    expect(csrf).toBe(sessionOk.csrfToken);
  });

  test("sessão expirada no meio do uso (401 na carteira) ⇒ volta ao login, sem mostrar dados", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1, name: "Início" })).toBeVisible();

    await mockSignedOut(page);
    await page.evaluate(() => window.dispatchEvent(new Event("focus")));

    await expect(page.getByRole("heading", { level: 1, name: "Entrar" })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("main")).not.toContainText("508,40");
  });

  test("página com CSP: nada de outra origem, nada embutido; o gráfico roda sem violar a política", async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (m) => /Content Security Policy|Refused to/i.test(m.text()) && violations.push(m.text()));
    const response = await page.goto("/ativo");

    const csp = response?.headers()["content-security-policy"] ?? "";
    for (const rule of ["default-src 'self'", "object-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'"]) expect(csp).toContain(rule);
    expect(response?.headers()["x-content-type-options"]).toBe("nosniff");
    await expect(page.locator("canvas").first()).toBeVisible();
    expect(violations).toEqual([]);
  });
});
