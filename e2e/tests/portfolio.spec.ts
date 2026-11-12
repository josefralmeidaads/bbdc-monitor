import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, healthMt5Down, mockHealth, mockPortfolio, portfolioWithManualQuote, portfolioWithMt5Quote, portfolioWithoutQuote, setStoredTheme, test } from "./fixtures.js";

// Dinheiro aparece como "R$ 531,20" (espaço inquebrável); \s cobre os dois espaços.
const brl = (text: string) => new RegExp(text.replace("R$ ", "R\\$\\s").replace(/[+−]/, (s) => `\\${s}`));

const section = (page: Page, question: string) => page.getByRole("region", { name: question });

test.describe("Visão geral — carteira (ticket 06)", () => {
  test("posição com as mesmas linhas, nomes e ordem do cartão da XP (decisão 10/11/2026)", async ({ page }) => {
    await mockPortfolio(page, portfolioWithManualQuote); // captura XP: 13,42 ⇒ R$ 536,80 · +R$ 28,40 (+5,59%)
    await page.goto("/");

    const position = section(page, "Quanto vale a posição?");
    // “Resultado não realizado” (decisão de 11/11/2026): o número é só o não realizado; na XP o equivalente se chama “Resultado total”.
    const labels = ["Quantidade", "Preço médio", "Preço atual", "Posição", "Resultado não realizado", "Valor aplicado"];
    // `allTextContents` não espera: aguarda as linhas aparecerem (o portão do login confere a sessão antes).
    await expect(position.getByRole("term")).toHaveCount(labels.length);
    const terms = (await position.getByRole("term").allTextContents()).map((t) => t.trim());
    labels.forEach((label, i) => expect(terms[i]?.startsWith(label), `${i}: ${terms[i]}`).toBe(true));

    const values = position.getByRole("definition");
    await expect(values.nth(0)).toHaveText("40");
    await expect(values.nth(1)).toHaveText(brl("R$ 12,71"));
    await expect(values.nth(2)).toHaveText(brl("R$ 13,42"));
    await expect(values.nth(3)).toHaveText(brl("R$ 536,80"));
    await expect(values.nth(4)).toContainText("+R$ 28,40 (+5,59%)");
    await expect(values.nth(5)).toHaveText(brl("R$ 508,40"));
    await expect(position).toContainText("informado por você: 09/11/2026 16:39"); // fonte e horário seguem no preço atual
    await expect(position).not.toContainText("12,65");
  });

  test("cotação de teste a R$ 13,28 ⇒ posição R$ 531,20 e lucro não realizado +R$ 22,80 (+4,48%)", async ({ page }) => {
    await page.goto("/");

    const position = section(page, "Quanto vale a posição?");
    await expect(position.getByRole("definition").filter({ hasText: "531,20" })).toHaveText(brl("R$ 531,20"));
    await expect(position).toContainText("40 BBDC3 × R$ 13,28");
    await expect(position).toContainText("+R$ 22,80 (+4,48%)");
    await expect(position.getByText("alta", { exact: true })).toBeAttached(); // sinal também para leitor de tela
    await expect(position).toContainText("R$ 508,40");
    await expect(position).toContainText("R$ 12,71");
    await expect(position.getByText("Fonte de teste")).toBeVisible();
    await expect(position).toContainText("negócio de 09/11/2026 11:30 · há 7 h"); // horário em São Paulo + idade
  });

  test("cotação manual 13,42 (captura XP 16:39) ⇒ R$ 536,80, +R$ 28,40 (+5,59%), selo Manual e horário informado", async ({ page }) => {
    await mockPortfolio(page, portfolioWithManualQuote);
    await page.goto("/");

    const position = section(page, "Quanto vale a posição?");
    await expect(position).toContainText("R$ 536,80");
    await expect(position).toContainText("+R$ 28,40 (+5,59%)");
    await expect(position.getByText("Manual", { exact: true })).toBeVisible();
    await expect(position).toContainText("informado por você: 09/11/2026 16:39 · há 1 min");
    await expect(position.getByText("Fonte de teste")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText(/tempo real|ao vivo/i);
  });

  test("cotação do MT5 da corretora ⇒ selo “MT5 · corretora”, horário do negócio em segundos, sem “ao vivo” antes da verificação", async ({ page }) => {
    await mockPortfolio(page, portfolioWithMt5Quote);
    await page.goto("/");

    const position = section(page, "Quanto vale a posição?");
    await expect(position).toContainText("R$ 536,00");
    await expect(position).toContainText("+R$ 27,60 (+5,43%)");
    await expect(position.getByText("MT5 · corretora", { exact: true })).toBeVisible();
    await expect(position).toContainText("negócio 09/11/2026 17:19:39 · há 2 s");
    await expect(page.locator("main")).not.toContainText(/tempo real|ao vivo/i);
  });

  test("cotação desatualizada ⇒ aviso explícito junto do valor (DR-04)", async ({ page }) => {
    await page.goto("/"); // fixture padrão: negócio das 11h30 visto às 18h30

    const position = section(page, "Quanto vale a posição?");
    await expect(position).toContainText("· desatualizado");
    await expect(position).toContainText("Cotação desatualizada: o valor e o lucro abaixo podem não refletir o mercado agora.");
    // Dado velho nunca é chamado de “atual” (missão Trust, 11/11; revisão de 12/11): mesmo rótulo do Ativo.
    await expect(position.getByRole("term").filter({ hasText: /^Último preço/ })).toHaveCount(1);
    await expect(position.getByRole("term").filter({ hasText: /^Preço atual/ })).toHaveCount(0);
  });

  test("MT5 fora do ar ⇒ o status do sistema mostra o motivo; nenhuma linha de brapi", async ({ page }) => {
    await mockHealth(page, healthMt5Down);
    await page.goto("/");

    const status = section(page, "O sistema está funcionando?");
    await expect(status).not.toContainText("Coleta de cotações");
    await expect(status).not.toContainText(/brapi/i);
    await expect(status).toContainText("MetaTrader 5");
    await expect(status).toContainText("MT5 sem resposta (terminal fechado, deslogado ou ponte desligada)");
  });

  test("com cotação, o plano ainda não é avaliado: nenhum rótulo de triagem nem tarja", async ({ page }) => {
    await page.goto("/");

    const plan = section(page, "O que o plano diz hoje?");
    await expect(plan).toContainText("Plano ainda não avaliado");
    await expect(page.getByText("Dados insuficientes")).toHaveCount(0);
    await expect(page.getByText("Manter", { exact: true })).toHaveCount(0);
    await expect(plan).toContainText("Não é recomendação profissional nem ordem de negociação");
  });

  test("caixa separado do lucro não realizado: saldo R$ 486,56 e orçamento R$ 1.000,00", async ({ page }) => {
    await page.goto("/");

    const cash = section(page, "Quanto há em caixa?");
    await expect(cash).toContainText("R$ 486,56");
    await expect(cash).toContainText("R$ 1.000,00");
    await expect(cash).toContainText("reconciliado em 09/11/2026 13:02");
    await expect(cash).not.toContainText("22,80");
  });

  test("sem cotação ⇒ tarja e rótulo DADOS INSUFICIENTES, valor e P&L “—”", async ({ page }) => {
    await mockPortfolio(page, portfolioWithoutQuote);
    await page.goto("/");

    await expect(page.getByRole("status").filter({ hasText: "Dados insuficientes" })).toContainText("Nenhum preço é estimado ou inventado");
    await expect(section(page, "O que o plano diz hoje?").locator(".type-verdict")).toHaveText("Dados insuficientes");
    const position = section(page, "Quanto vale a posição?");
    await expect(position).toContainText("40 BBDC3 × —");
    await expect(position.getByRole("definition").filter({ hasText: "—" })).toHaveCount(3); // posição, lucro e cotação
    await expect(position).toContainText("nenhuma cotação válida");
    await expect(position.getByText("Fonte de teste")).toHaveCount(0);
  });

  test("o preço médio da XP (R$ 12,65) não aparece em lugar nenhum", async ({ page }) => {
    await page.goto("/");
    await expect(section(page, "Quanto vale a posição?")).toContainText("12,71");

    expect(await page.locator("body").innerText()).not.toMatch(/12[,.]65/);
  });

  test("API fora ⇒ erro explicado com opção de tentar de novo, sem números inventados", async ({ page }) => {
    await page.route("**/api/v1/portfolio", (route) => route.fulfill({ status: 502, body: "Bad Gateway" }));
    await page.goto("/");

    const position = section(page, "O que o plano diz hoje?");
    await expect(position.getByRole("alert")).toContainText("A carteira não carregou.");
    await expect(position.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
    await expect(page.locator("main")).not.toContainText("531,20");
  });

  for (const width of [320, 375, 390]) {
    test(`sem rolagem horizontal em ${width} px, com e sem cotação`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const withQuote of [true, false]) {
        if (!withQuote) await mockPortfolio(page, portfolioWithoutQuote);
        await page.goto("/");
        await expect(section(page, "Quanto há em caixa?")).toContainText("486,56");
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, withQuote ? "com cotação" : "sem cotação").toBeLessThanOrEqual(0);
      }
    });
  }

  for (const theme of ["dark", "light"] as const) {
    test(`axe sem violações no estado sem cotação (tarja preta), tema ${theme}`, async ({ page }) => {
      await setStoredTheme(page, theme);
      await mockPortfolio(page, portfolioWithoutQuote);
      await page.goto("/");
      await expect(page.getByRole("status").filter({ hasText: "Dados insuficientes" })).toBeVisible();

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
        .analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});

// Sessão 17 (12/11/2026): aviso de caixa negativo no saldo atual — sem região viva (o ciclo de 2 s não repete o aviso).
test.describe("Aviso de caixa negativo na Início", () => {
  test("positivo → negativo → zero sem F5: o aviso aparece com valor e contexto e some; nunca duplica", async ({ page }) => {
    const state = { cash: "12.66", fail: false };
    await page.route("**/api/v1/portfolio", (route) =>
      state.fail ? route.fulfill({ status: 503, json: { title: "indisponível" } }) : route.fulfill({ json: { ...portfolioWithMt5Quote, cash: { ...portfolioWithMt5Quote.cash, unappliedBalance: state.cash } } }),
    );
    await page.goto("/");
    const cash = section(page, "Quanto há em caixa?");
    await expect(cash).toContainText("12,66");
    await expect(page.getByTestId("negative-cash")).toHaveCount(0);

    state.cash = "-5.04";
    const notice = page.getByTestId("negative-cash");
    await expect(notice).toBeVisible({ timeout: 6_000 });
    await expect(notice).toContainText(brl("−R$ 5,04"));
    await expect(notice).toContainText("Não é perda de mercado");
    await expect(notice).not.toHaveAttribute("role", /.+/); // sem anúncio repetido a cada atualização
    await expect(cash.getByTestId("negative-cash")).toHaveCount(1);
    expect(await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze().then((r) => r.violations)).toEqual([]);

    // API fora: o último saldo conhecido continua na tela (com o aviso), nada é inventado nem zerado.
    state.fail = true;
    await page.waitForTimeout(4_500);
    await expect(page.getByTestId("negative-cash")).toHaveCount(1);
    state.fail = false;

    state.cash = "0.00";
    await expect(page.getByTestId("negative-cash")).toHaveCount(0, { timeout: 6_000 });
    await expect(cash).toContainText("0,00");
  });
});
