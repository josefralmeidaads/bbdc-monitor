import AxeBuilder from "@axe-core/playwright";
import { barsEmpty, barsToday, expect, mockBars, test } from "./fixtures.js";

/** 250 barras de 1 min a partir de 10:00 de 10/11 (mais que o limite inicial da tabela). */
const barsMany = {
  ...barsToday,
  // Volume = permutação de 100 a 25.000 (o maior não é o mais recente); a cada 3 candles, um de queda.
  bars: Array.from({ length: 250 }, (_, i) => ({
    start: new Date(Date.parse("2026-11-10T13:00:00.000Z") + i * 60_000).toISOString(),
    open: "13.50",
    high: "13.52",
    low: "13.48",
    close: i % 3 === 0 ? "13.49" : "13.51",
    volume: String((((i * 37) % 250) + 1) * 100),
  })),
};

// Tela do ativo (ticket 17d, ADR-0011): no modelo do Home Broker da XP, para leigo e trader.
test.describe("Ativo BBDC3 — gráfico de preço", () => {
  test("abre em candle de 1 min como o Home Broker: ativo, preço, variação e OHLCV na mesma barra", async ({ page }) => {
    await page.goto("/ativo");

    await expect(page.getByRole("heading", { level: 1, name: "Ativo BBDC3" })).toBeVisible();
    const toolbar = page.getByRole("toolbar", { name: "Gráfico de BBDC3" });
    await expect(toolbar).toContainText("BBDC3");
    await expect(toolbar).toContainText("13,55");
    await expect(toolbar).toContainText("+0,97%");
    // Procedência do preço: horário do negócio, idade e qualidade (nunca “ao vivo”).
    await expect(page.getByTestId("quote-provenance")).toHaveText(/negócio 10:19:42 · há 18 s · atrasado/);
    await expect(page.getByRole("radio", { name: "Candle" })).toBeChecked();
    await expect(page.getByLabel("Tempo do candle")).toHaveValue("1m");

    const ohlc = page.getByTestId("ohlcv");
    for (const text of ["Abr 13,58", "Máx 13,58", "Mín 13,52", "Fch 13,55", "Vol 38 mil"]) await expect(ohlc).toContainText(text);

    const chart = page.getByRole("img", { name: /Gráfico de candles de BBDC3/ });
    await expect(chart).toHaveAccessibleName(/4 candles de 1 min.*último R\$\s13,55/);
    await expect(page.locator("canvas").first()).toBeVisible();
    await expect(page.getByText("MT5 · corretora", { exact: true })).toBeVisible();
    // Logo do banco ao lado do ticker, como no Home Broker (decorativa: o ticker já está escrito).
    const logo = toolbar.locator('img[src="/logos/bbdc.svg"]');
    await expect(logo).toBeVisible();
    await expect(logo).toHaveAttribute("alt", "");
    expect((await page.request.get("/logos/bbdc.svg")).status()).toBe(200);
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
    await expect(legend).toContainText("Linha tracejada amarela");
    await expect(legend).toContainText("A linha é sempre verde");
    await expect(legend).not.toContainText(/[▲▼]/);
    await expect(legend).toContainText(/resultado do dia/i);
  });

  test("linha da posição como no Home Broker: 40 C e o resultado do dia contra o fechamento anterior (sem botão de zerar)", async ({ page }) => {
    await page.goto("/ativo");

    const chip = page.getByTestId("position-line");
    await expect(chip).toBeVisible();
    await expect(chip).toContainText("40 C");
    // Como a XP: positivo sem "+" ("R$ 5,20"), negativo com "−".
    await expect(chip).toHaveText(/40 C\s*R\$\s5,20$/);
    await expect(chip.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("img", { name: /Gráfico de candles/ })).toHaveAccessibleName(/40 ações.*resultado do dia \+R\$\s5,20 \(\+0,97%\).*13,42/);
  });

  test("passar o mouse no gráfico mostra o candle do cursor; ao sair, volta ao último", async ({ page }, info) => {
    test.skip(info.project.name === "mobile", "hover é de mouse");
    await page.goto("/ativo");
    const chart = page.getByRole("img", { name: /Gráfico de candles/ });
    await expect(page.locator("canvas").first()).toBeVisible();
    const box = (await chart.boundingBox())!;
    const ohlc = page.getByTestId("ohlcv");

    // Os 4 candles ocupam a parte esquerda (à direita fica a folga de 6 candles, como no Home Broker).
    await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2);
    await page.mouse.move(box.x + box.width * 0.12, box.y + box.height / 2);
    await expect(ohlc).toContainText(/10:0[05]|10:1[05]/);
    await page.mouse.move(0, 0);
    await expect(ohlc).toContainText("Último");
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

  test("a cada 2 s pede só o candle corrente (since), sem baixar o histórico de novo", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (r) => r.url().includes("/api/v1/bars") && requests.push(new URL(r.url()).search));
    await page.goto("/ativo");
    await expect(page.locator("canvas").first()).toBeVisible();

    await expect.poll(() => requests.find((q) => q.includes("since=")), { timeout: 6_000 }).toContain("since=2026-11-10T13%3A15%3A00.000Z");
    // Depois que o polling começa, nada de histórico inteiro de novo (em dev o StrictMode pode cancelar e refazer a 1ª busca).
    const firstLive = requests.findIndex((q) => q.includes("since="));
    expect(requests.slice(firstLive).filter((q) => !q.includes("since="))).toEqual([]);
    // O incremento não duplica candles: continuam 4.
    await expect(page.getByRole("img", { name: /Gráfico de candles/ })).toHaveAccessibleName(/4 candles de 1 min/);
  });

  test("tabela alternativa com as mesmas barras, para leitor de tela e teclado", async ({ page }) => {
    await page.goto("/ativo");

    await page.getByText("Ver os dados em tabela").click();

    const table = page.getByRole("table", { name: /Candles de 1 min de BBDC3/ });
    await expect(table.getByRole("row")).toHaveCount(5); // cabeçalho + 4 barras
    await expect(table.getByRole("row").nth(1)).toContainText("10:15");
    await expect(table.getByRole("row").nth(1)).toContainText("13,55");
  });

  test("tabela estilo Home Broker: montada só quando aberta, 20 por página, rodapé com paginação", async ({ page }) => {
    await mockBars(page, barsMany);
    await page.goto("/ativo");
    await expect(page.locator("canvas").first()).toBeVisible();
    // O lightweight-charts usa uma <table> interna: a nossa é a que tem nome.
    await expect(page.getByRole("table", { name: /Candles de/ })).toHaveCount(0);

    await page.getByText("Ver os dados em tabela").click();
    const table = page.getByRole("table", { name: /Candles de 1 min de BBDC3/ });
    await expect(table.getByRole("row")).toHaveCount(21); // cabeçalho + 20
    await expect(table.getByRole("row").nth(1)).toContainText("14:09"); // mais recente primeiro
    const pager = page.getByRole("navigation", { name: "Páginas da tabela" });
    await expect(pager).toContainText("1–20 de 250");
    await expect(pager).toContainText("Página 1 de 13");

    await pager.getByRole("button", { name: "Próxima página" }).click();
    await expect(pager).toContainText("21–40 de 250");
    await expect(table.getByRole("row").nth(1)).toContainText("13:49");
    await pager.getByLabel("Linhas por página").selectOption("50");
    await expect(table.getByRole("row")).toHaveCount(51);
    await expect(pager).toContainText("1–50 de 250");
  });

  test("tabela ordena pela coluna (maior/menor) e mostra o sentido para leitor de tela", async ({ page }) => {
    await mockBars(page, barsMany);
    await page.goto("/ativo");
    await page.getByText("Ver os dados em tabela").click();
    const table = page.getByRole("table", { name: /Candles de 1 min de BBDC3/ });
    const volume = table.getByRole("columnheader", { name: /Volume/ });

    await volume.getByRole("button").click();
    await expect(volume).toHaveAttribute("aria-sort", "descending");
    await expect(table.getByRole("row").nth(1).getByRole("cell").last()).toHaveText("25 mil");
    await volume.getByRole("button").click();
    await expect(volume).toHaveAttribute("aria-sort", "ascending");
    await expect(table.getByRole("row").nth(1).getByRole("cell").last()).toHaveText("100");
    await expect(table.getByRole("columnheader", { name: /Horário/ })).toHaveAttribute("aria-sort", "none");
  });

  test("badge do candle: alta/queda com palavra e sinal (a cor só reforça)", async ({ page }) => {
    await page.goto("/ativo");
    await page.getByText("Ver os dados em tabela").click();
    const table = page.getByRole("table", { name: /Candles de 1 min de BBDC3/ });

    await expect(table.getByRole("row").nth(1)).toContainText("Queda"); // 10:15: 13,58 → 13,55
    await expect(table.getByRole("row").nth(4)).toContainText("Alta"); // 10:00: 13,48 → 13,54
    await expect(table.getByRole("row").nth(1).locator("svg.lucide-trending-down")).toHaveCount(1);
    await expect(table).not.toContainText(/[▲▼]/);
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

      // Com a legenda e a tabela abertas (badges e paginação também entram no axe).
      await page.getByText("Como ler este gráfico").click();
      await page.getByText("Ver os dados em tabela").click();
      await expect(page.getByRole("table", { name: /Candles de/ })).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
    });
  }
});
