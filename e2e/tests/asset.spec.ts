import AxeBuilder from "@axe-core/playwright";
import { barsEmpty, expect, mockBars, test } from "./fixtures.js";

// Tela do ativo (ticket 17d, ADR-0011): no modelo do Home Broker da XP, para leigo e trader.
test.describe("Ativo BBDC3 — gráfico de preço", () => {
  test("abre em candle de 1 min como o Home Broker: ativo, preço, variação e OHLCV na mesma barra", async ({ page }) => {
    await page.goto("/ativo");

    await expect(page.getByRole("heading", { level: 1, name: "Ativo BBDC3" })).toBeVisible();
    const toolbar = page.getByRole("toolbar", { name: "Gráfico de BBDC3" });
    await expect(toolbar).toContainText("BBDC3");
    await expect(toolbar).toContainText("13,55");
    await expect(toolbar).toContainText("+0,97%");
    await expect(page.getByRole("radio", { name: "Candle" })).toBeChecked();
    await expect(page.getByLabel("Tempo do candle")).toHaveValue("1m");

    const ohlc = page.getByTestId("ohlcv");
    for (const text of ["Abr 13,58", "Máx 13,58", "Mín 13,52", "Fch 13,55", "Vol 38 mil"]) await expect(ohlc).toContainText(text);

    const chart = page.getByRole("img", { name: /Gráfico de candles de BBDC3/ });
    await expect(chart).toHaveAccessibleName(/4 candles de 1 min.*último R\$\s13,55/);
    await expect(page.locator("canvas").first()).toBeVisible();
    await expect(page.getByText("MT5 · corretora", { exact: true })).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/tempo real|ao vivo|12,65/i);
  });

  test("custo médio: botão traz a linha para a tela; a legenda explica em linguagem simples", async ({ page }) => {
    await page.goto("/ativo");

    const cost = page.getByRole("button", { name: /Custo médio R\$\s12,71/ });
    await expect(cost).toHaveAttribute("aria-pressed", "false");
    await cost.click();
    await expect(cost).toHaveAttribute("aria-pressed", "true");

    await page.getByText("Como ler este gráfico").click();
    const legend = page.getByRole("list", { name: "Como ler o gráfico" });
    await expect(legend).toContainText("fechou acima da abertura");
    await expect(legend).toContainText("fechou abaixo da abertura");
    await expect(legend).toContainText(/seu custo médio/i);
  });

  test("troca de tipo (linha, área, barras) mantém os mesmos dados", async ({ page }) => {
    await page.goto("/ativo");

    for (const [name, word] of [["Linha", "linha"], ["Área", "área"], ["Barras", "barras OHLC"], ["Candle", "candles"]] as const) {
      await page.getByRole("radio", { name }).click();
      await expect(page.getByRole("radio", { name })).toBeChecked();
      await expect(page.getByRole("img", { name: new RegExp(`Gráfico de ${word} de BBDC3`) })).toBeVisible();
    }
  });

  test("trocar o tempo pede as barras certas à API", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (r) => r.url().includes("/api/v1/bars") && requests.push(new URL(r.url()).search));
    await page.goto("/ativo");

    await page.getByLabel("Tempo do candle").selectOption("1D");

    await expect.poll(() => requests.at(-1)).toContain("timeframe=1D");
    expect(requests[0]).toContain("timeframe=1m&range=5D");
  });

  test("tabela alternativa com as mesmas barras, para leitor de tela e teclado", async ({ page }) => {
    await page.goto("/ativo");

    await page.getByText("Ver os dados em tabela").click();

    const table = page.getByRole("table", { name: /Candles de 1 min de BBDC3/ });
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
