import AxeBuilder from "@axe-core/playwright";
import { barsEmpty, expect, mockBars, test } from "./fixtures.js";

// Tela do ativo (ticket 17d, ADR-0011): candle padrão como o Home Broker da XP, para leigo e trader.
test.describe("Ativo BBDC3 — gráfico de preço", () => {
  test("abre em candle de 5 min do último pregão, com OHLCV da última barra, fonte e custo médio", async ({ page }) => {
    await page.goto("/ativo");

    await expect(page.getByRole("heading", { level: 1, name: "Ativo BBDC3" })).toBeVisible();
    await expect(page.getByRole("radio", { name: "Candle" })).toBeChecked();
    await expect(page.getByLabel("Tempo do candle")).toHaveValue("5m");
    await expect(page.getByLabel("Período")).toHaveValue("1D");

    const ohlc = page.getByTestId("ohlcv");
    await expect(ohlc).toContainText("Abr 13,58");
    await expect(ohlc).toContainText("Máx 13,58");
    await expect(ohlc).toContainText("Mín 13,52");
    await expect(ohlc).toContainText("Fch 13,55");
    await expect(ohlc).toContainText("Vol 38 mil");

    const chart = page.getByRole("img", { name: /Gráfico de candles de BBDC3/ });
    await expect(chart).toBeVisible();
    await expect(chart).toHaveAccessibleName(/4 candles de 5 min.*último R\$\s13,55/);
    await expect(page.locator("canvas").first()).toBeVisible();

    await expect(page.getByText("MT5 · corretora", { exact: true })).toBeVisible();
    const legend = page.getByRole("list", { name: "Como ler o gráfico" });
    await expect(legend).toContainText("fechou acima da abertura");
    await expect(legend).toContainText("fechou abaixo da abertura");
    await expect(legend).toContainText(/Seu custo médio R\$\s12,71/);
    await expect(page.locator("main")).not.toContainText(/tempo real|ao vivo|12,65/i);
  });

  test("troca de tipo (linha, área, barras) mantém os mesmos dados", async ({ page }) => {
    await page.goto("/ativo");

    for (const [name, word] of [["Linha", "linha"], ["Área", "área"], ["Barras", "barras OHLC"], ["Candle", "candles"]] as const) {
      await page.locator("label").filter({ hasText: new RegExp(`^${name}$`) }).click(); // o rádio é sr-only; clica-se no rótulo
      await expect(page.getByRole("radio", { name })).toBeChecked();
      await expect(page.getByRole("img", { name: new RegExp(`Gráfico de ${word} de BBDC3`) })).toBeVisible();
    }
  });

  test("tempo de 1 min só oferece períodos até 5 dias", async ({ page }) => {
    await page.goto("/ativo");

    await page.getByLabel("Tempo do candle").selectOption("1m");

    const options = await page.getByLabel("Período").locator("option").allTextContents();
    expect(options).toEqual(["Último pregão", "5 dias"]);
  });

  test("tabela alternativa com as mesmas barras, para leitor de tela e teclado", async ({ page }) => {
    await page.goto("/ativo");

    await page.getByText("Ver os dados em tabela").click();

    const table = page.getByRole("table", { name: /Candles de 5 min de BBDC3/ });
    await expect(table.getByRole("row")).toHaveCount(5); // cabeçalho + 4 barras
    await expect(table.getByRole("row").nth(1)).toContainText("10:15");
    await expect(table.getByRole("row").nth(1)).toContainText("13,55");
  });

  test("sem barras ⇒ explica como ter o gráfico, sem desenhar nada", async ({ page }) => {
    await mockBars(page, barsEmpty);
    await page.goto("/ativo");

    await expect(page.getByText("Ainda sem candles do MetaTrader 5")).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  for (const width of [320, 1280]) {
    test(`sem rolagem horizontal e sem violações de acessibilidade em ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/ativo");
      await expect(page.getByRole("img", { name: /Gráfico de candles/ })).toBeVisible();

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});
