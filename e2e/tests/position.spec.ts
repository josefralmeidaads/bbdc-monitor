import AxeBuilder from "@axe-core/playwright";
import { expect, mockPortfolio, portfolioLikeXpPrint, portfolioWithoutQuote, portfolioWithQuote, setStoredTheme, test } from "./fixtures.js";

// Dinheiro aparece com espaço inquebrável ("R$ 530,80"); \s cobre os dois.
const brl = (text: string) => new RegExp(text.replace("R$ ", "R\\$\\s").replace(/[+−]/, (s) => `\\${s}`));

test.describe("Tela Posição (ticket 36)", () => {
  test("cenário do print da corretora: total, resultados, valor aplicado e cartão do ativo", async ({ page }) => {
    await mockPortfolio(page, portfolioLikeXpPrint); // 40 × 13,27 = 530,80 · +22,40 (+4,41%) · dia −6,00 contra 13,42
    await page.goto("/posicao");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Posição");
    await expect(page).toHaveTitle("Posição · JFA · BBDC Monitor");
    await expect(page.getByTestId("position-total")).toHaveText(brl("R$ 530,80"));
    await expect(page.getByTestId("position-result")).toContainText("+R$ 22,40 (+4,41%)");
    // O rótulo diz o que o número é: só o não realizado (decisão de 11/11/2026); nenhum “Resultado total” na tela.
    await expect(page.getByText("Resultado não realizado").first()).toBeVisible();
    await expect(page.locator("main")).not.toContainText("Resultado total");
    // DR-07: base no fechamento anterior (536,80) ⇒ −1,12%; a corretora mostra −1,18% (base no valor aplicado).
    await expect(page.getByTestId("position-day")).toContainText("−R$ 6,00 (−1,12%)");
    await expect(page.getByTestId("position-day").getByText("queda", { exact: true })).toBeAttached(); // não só cor
    await expect(page.getByTestId("position-cost")).toHaveText(brl("R$ 508,40"));
    await expect(page.getByTestId("position-provenance")).toContainText("MT5 · corretora");
    await expect(page.getByTestId("position-provenance")).toContainText("negócio 10/11/2026 14:27:00");
    await expect(page.locator("body")).not.toContainText(/ao vivo|tempo real/i);

    await expect(page.getByRole("heading", { name: "Meus ativos (1)" })).toBeVisible();
    const card = page.getByRole("article", { name: "BBDC3" });
    await expect(card).toContainText("Bradesco");
    const values = card.getByRole("definition");
    await expect(values.nth(0)).toHaveText("40");
    await expect(values.nth(1)).toHaveText(brl("R$ 12,71"));
    await expect(values.nth(2)).toHaveText(brl("R$ 13,27"));
    await expect(values.nth(3)).toHaveText(brl("R$ 530,80"));
    await expect(values.nth(4)).toContainText("+R$ 22,40 (+4,41%)");
    await expect(page.locator("body")).not.toContainText("12,65"); // preço médio da XP nunca aparece
    await expect(page.getByRole("button", { name: /negociar|comprar|vender/i })).toHaveCount(0); // nenhuma ordem
    await expect(page.getByRole("link", { name: /negociar|comprar|vender/i })).toHaveCount(0);
  });

  test("Conselheiro: sem avaliação do plano, nenhuma recomendação inventada", async ({ page }) => {
    await page.goto("/posicao");
    const advisor = page.getByRole("region", { name: "Conselheiro JFA" });
    await expect(advisor).toContainText("Plano ainda não avaliado");
    await expect(advisor).not.toContainText(/Manter|Avaliar compra|Avaliar venda/);
  });

  test("sem cotação: tarja de dados insuficientes, valores “—” e resultado do dia sem número", async ({ page }) => {
    await mockPortfolio(page, portfolioWithoutQuote);
    await page.goto("/posicao");
    await expect(page.getByTestId("position-total")).toHaveText("—");
    await expect(page.getByTestId("position-day")).toHaveText("—");
    await expect(page.getByRole("region", { name: "Conselheiro JFA" })).toContainText("Dados insuficientes");
    await expect(page.getByRole("article", { name: "BBDC3" })).toContainText("NÃO INFORMADO");
  });

  test("“Detalhes” abre a tela do ativo com a tabela aberta; “Ver no gráfico” abre o gráfico; voltar retorna à Posição", async ({ page }) => {
    await page.goto("/posicao");
    await page.getByRole("link", { name: "Detalhes: BBDC3" }).click();
    await expect(page).toHaveURL(/\/ativo#tabela$/);
    await expect(page.getByRole("table", { name: /Candles de/ })).toBeVisible();

    await page.goBack();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Posição");
    await page.getByRole("link", { name: "Ver no gráfico: BBDC3" }).click();
    await expect(page).toHaveURL(/\/ativo$/);
    await expect(page.getByRole("region", { name: "Como o preço andou?" })).toBeVisible();

    await page.goto("/posicao");
    await page.getByRole("link", { name: "Voltar ao Início" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Início");
  });

  test("“Ordenar” abre o menu pelo teclado, marca a opção e fecha no Esc", async ({ page }) => {
    await page.goto("/posicao");
    const trigger = page.getByRole("button", { name: /^Ordenar/ });
    await trigger.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("menu");
    await expect(menu.getByRole("menuitemradio", { name: "Maior posição" })).toHaveAttribute("aria-checked", "true");
    await menu.getByRole("menuitemradio", { name: "Ticker (A–Z)" }).click();
    await expect(trigger).toHaveAccessibleName(/Ticker \(A–Z\)/);
    await trigger.click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await expect(trigger).toBeFocused();
  });

  test("(i) explica o total e o resultado do dia ao toque", async ({ page }) => {
    await mockPortfolio(page, portfolioLikeXpPrint);
    await page.goto("/posicao");
    await page.getByRole("button", { name: "Como o resultado do dia é calculado" }).click();
    await expect(page.getByRole("dialog")).toContainText("fechamento do pregão anterior");
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Como o total é calculado" }).click();
    await expect(page.getByRole("dialog")).toContainText("40 BBDC3 × R$");
  });

  test("Posição está no menu (PC e celular)", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    await nav.getByRole("link", { name: "Posição" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Posição");
    await expect(nav.getByRole("link", { name: "Posição" })).toHaveAttribute("aria-current", "page");
  });

  // CA do ticket 36: 320, 390 e 1440 px, nos dois temas.
  for (const [theme, width] of [["dark", 320], ["light", 390], ["dark", 1440], ["light", 1440]] as const) {
    test(`axe (WCAG 2.2 AA) em ${width} px no tema ${theme}, com o menu aberto`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await setStoredTheme(page, theme);
      await mockPortfolio(page, portfolioLikeXpPrint);
      await page.goto("/posicao");
      await expect(page.getByTestId("position-total")).toHaveText(brl("R$ 530,80"));
      const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"];
      const violations = async () => (await new AxeBuilder({ page }).withTags(tags).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
      expect(await violations()).toEqual([]);
      await page.getByRole("button", { name: /^Ordenar/ }).click();
      await expect(page.getByRole("menu")).toBeVisible();
      expect(await violations()).toEqual([]);
    });
  }

  test("cotação de teste 13,28 (DR-19): mesmos números da Início", async ({ page }) => {
    await mockPortfolio(page, portfolioWithQuote);
    await page.goto("/posicao");
    await expect(page.getByTestId("position-total")).toHaveText(brl("R$ 531,20"));
    await expect(page.getByTestId("position-day")).toContainText("+R$ 10,00 (+1,92%)"); // CA do ticket 13
    await expect(page.getByTestId("position-result")).toContainText("+R$ 22,80 (+4,48%)");
    // Negócio de 7 h atrás (DESATUALIZADO): “Último preço”, nunca “Preço atual” (revisão de 12/11/2026).
    await expect(page.getByText("Último preço", { exact: true })).toBeVisible();
    await expect(page.getByText("Preço atual", { exact: true })).toHaveCount(0);
  });
});

test("ordem da tela (pedido do investidor, 10/11/2026): Conselheiro → Total em Bolsa → Meus ativos", async ({ page }) => {
  await page.goto("/posicao");
  const headings = page.getByRole("heading", { level: 2 });
  await expect(headings.nth(0)).toHaveText("Conselheiro JFA");
  await expect(headings.nth(1)).toContainText("Total em Bolsa de Valores");
  await expect(headings.nth(2)).toHaveText("Meus ativos (1)");
});
