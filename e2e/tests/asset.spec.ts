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

/** Fracionário sintético (ticket 35): outra série; a linha da posição é a mesma do BBDC3 (o servidor calcula pelo lote padrão). */
const barsFractional = {
  ...barsToday,
  symbol: "BBDC3F" as const,
  market: "FRACIONARIO" as const,
  bars: [
    { start: "2026-11-10T13:00:00.000Z", open: "13.50", high: "13.56", low: "13.50", close: "13.56", volume: "310" },
    { start: "2026-11-10T13:05:00.000Z", open: "13.56", high: "13.62", low: "13.55", close: "13.61", volume: "145" },
  ],
  quote: { ...barsToday.quote!, last: "13.61", previousClose: "13.44", changePct: "1.26", lastTrade: null },
  position: barsToday.position,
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
    // Mesmo (i) da Início e da Posição (Bloco 1): “atrasado” = sem contrato de tempo real, não a idade.
    await page.getByTestId("quote-provenance").getByRole("button", { name: "O que significa “atrasado”" }).click();
    await expect(page.getByText(/“Atrasado” não é a idade do preço/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("radio", { name: "Candle" })).toBeChecked();
    await expect(page.getByLabel("Tempo do candle")).toHaveValue("1m");

    // Duas linhas: o DIA, como a Lista de ativos da corretora (ticket 40), e o CANDLE, como o cabeçalho do Home Broker
    // (sem cursor, em branco como a corretora: "Abr –"; o horário do candle fica só para leitor de tela).
    await expect(page.getByTestId("ohlcv-day")).toHaveText(/Dia 10\/11\s*Fech\. ant\. 13,42\s*Abr 13,48\s*Máx 13,63\s*Mín 13,48\s*Atual 13,55\s*Vol\. negociado ≈ R\$\s2,2\smi\s*Negócios 8\.151/);
    await expect(page.getByTestId("ohlcv")).toHaveText(/Nenhum candle marcado:\s*Abr –\s*Máx –\s*Mín –\s*Fch –\s*Vol –/);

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

  test("custo médio: botão liga e desliga a linha; a legenda explica em linguagem simples", async ({ page }) => {
    await page.goto("/ativo");

    const cost = page.getByRole("button", { name: /Custo médio R\$\s12,71/ });
    await expect(cost).toHaveAttribute("aria-pressed", "true");
    await cost.click();
    await expect(cost).toHaveAttribute("aria-pressed", "false");

    await page.getByText("Como ler este gráfico").click();
    const legend = page.getByRole("list", { name: "Como ler o gráfico" });
    await expect(legend).toContainText("fechou acima da abertura");
    await expect(legend).toContainText("fechou abaixo da abertura");
    await expect(legend).toContainText(/seu custo médio/i);
    await expect(legend).toContainText("Linha tracejada amarela");
    // Missão Trust (11/11/2026): fato (preço × custo médio), não promessa de lucro — taxas de venda e IR ficam de fora.
    await expect(legend).toContainText("o preço está acima do seu custo médio");
    await expect(legend).toContainText("sem contar taxas de venda e imposto");
    await expect(legend).not.toContainText("a posição está no lucro");
    await expect(legend).toContainText("A linha é sempre verde");
    await expect(legend).not.toContainText(/[▲▼]/);
    await expect(legend).toContainText(/resultado do dia/i);
  });

  // Defeito relatado pelo investidor em 12/11/2026 (print 10:21): com o preço perto do custo médio (13,10), clicar
  // “Custo médio” não mudava nada — o botão só puxava a escala, e a linha já estava na tela. Agora liga e desliga.
  test("botão “Custo médio” liga e desliga a linha, mesmo com o preço perto do custo", async ({ page }) => {
    await page.goto("/ativo");
    await expect.poll(() => page.evaluate(() => Boolean((window as unknown as { __bbdcChartProbe?: unknown }).__bbdcChartProbe))).toBe(true);
    const lines = () => page.evaluate(() => (window as unknown as { __bbdcChartProbe: { priceLines(): string[] } }).__bbdcChartProbe.priceLines());
    const range = () => page.evaluate(() => (window as unknown as { __bbdcChartProbe: { priceRange(): { from: number; to: number } | null } }).__bbdcChartProbe.priceRange());
    const cost = page.getByRole("button", { name: /Custo médio R\$\s12,71/ });

    // Ligado ao abrir: a linha aparece e cabe na escala (12,71 dentro da faixa visível).
    await expect(cost).toHaveAttribute("aria-pressed", "true");
    await expect.poll(lines).toEqual(["Custo médio"]);
    await expect.poll(async () => (await range())!.from).toBeLessThanOrEqual(12.71);

    await cost.click();
    await expect(cost).toHaveAttribute("aria-pressed", "false");
    await expect.poll(lines).toEqual([]);

    await cost.click();
    await expect(cost).toHaveAttribute("aria-pressed", "true");
    await expect.poll(lines).toEqual(["Custo médio"]);
  });

  test("linha da posição como no Home Broker: 40 C e o resultado do dia contra o fechamento anterior (sem botão de zerar)", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-10T10:20:00-03:00")); // mesmo pregão do fixture: sem data no chip
    await page.goto("/ativo");

    const chip = page.getByTestId("position-line");
    await expect(chip).toBeVisible();
    await expect(chip).toContainText("40 C");
    // Como a XP: positivo sem "+" ("R$ 5,20"), negativo com "−".
    await expect(chip).toHaveText(/40 C\s*R\$\s5,20$/);
    await expect(chip.getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("img", { name: /Gráfico de candles/ })).toHaveAccessibleName(/40 ações.*resultado do dia \+R\$\s5,20 \(\+0,97%\).*13,42/);
  });

  test("passar o mouse no gráfico mostra o candle do cursor; ao sair, ele fica (como o Home Broker)", async ({ page }, info) => {
    test.skip(info.project.name === "mobile", "hover é de mouse");
    await page.goto("/ativo");
    const chart = page.getByRole("img", { name: /Gráfico de candles/ });
    await expect(page.locator("canvas").first()).toBeVisible();
    const box = (await chart.boundingBox())!;
    const ohlc = page.getByTestId("ohlcv");

    // Os 4 candles ocupam a parte esquerda (à direita fica a folga de 6 candles, como no Home Broker).
    await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2);
    await page.mouse.move(box.x + box.width * 0.12, box.y + box.height / 2);
    await expect(ohlc).toContainText(/Candle 10:0[05]/);
    await expect(ohlc).toContainText("Vol"); // o candle do cursor mostra também o volume dele
    const marked = await ohlc.textContent();
    await page.mouse.move(0, 0);
    await expect(ohlc).toHaveText(marked!); // fica no candle marcado, como o Home Broker
    await expect(page.getByTestId("ohlcv-day")).toContainText("Dia 10/11"); // o dia não muda com o mouse
  });

  // Missão de consolidação (11/11/2026), P2: fora do pregão do resultado, o chip diz DE QUAL pregão ele é — um valor de
  // dias atrás nunca aparece como se fosse de hoje. No pregão do próprio dia, nada muda (chip curto no celular).
  test("chip da posição com a data quando o resultado é de um pregão anterior (10/11 visto em 12/11)", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-12T12:00:00-03:00"));
    await page.goto("/ativo");

    const chip = page.getByTestId("position-line");
    await expect(chip).toHaveText(/40 C · 10\/11\s*R\$\s5,20$/);
    await expect(page.getByRole("img", { name: /Gráfico de candles/ })).toHaveAccessibleName(/40 ações.*resultado do pregão de 10\/11 \+R\$\s5,20/);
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
    page.on("request", (r) => r.url().includes("/api/v1/bars") && !r.url().includes("timeframe=1D&range=1D") && requests.push(new URL(r.url()).search));
    await page.goto("/ativo");

    await page.getByLabel("Tempo do candle").selectOption("1D");

    await expect.poll(() => requests.at(-1)).toContain("timeframe=1D");
    expect(requests[0]).toContain("timeframe=1m&range=5D");
  });

  test("a cada 2 s pede só o candle corrente (since), sem baixar o histórico de novo", async ({ page }) => {
    const requests: string[] = [];
    page.on("request", (r) => r.url().includes("/api/v1/bars") && !r.url().includes("timeframe=1D&range=1D") && requests.push(new URL(r.url()).search));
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

  test("BBDC3F (ticket 35): o fracionário é outra série, com o mercado escrito e os mesmos indicadores da posição do BBDC3", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-10T10:20:00-03:00")); // pregão do fixture: “resultado do dia”
    const symbols: string[] = [];
    await page.route("**/api/v1/bars**", (route) => {
      const url = new URL(route.request().url());
      const symbol = url.searchParams.get("symbol") ?? "BBDC3";
      symbols.push(symbol);
      const timeframe = url.searchParams.get("timeframe") ?? "1m";
      const range = url.searchParams.get("range") ?? "5D";
      return route.fulfill({ json: { ...(symbol === "BBDC3F" ? barsFractional : barsToday), timeframe, range } });
    });
    await page.goto("/ativo");

    const market = page.getByRole("radiogroup", { name: "Mercado" });
    await expect(market.getByRole("radio", { name: /BBDC3, lote padrão/ })).toBeChecked();
    await expect(page.getByTestId("market")).toHaveText("lote padrão");
    const chip = page.getByTestId("position-line");
    await expect(chip).toContainText("40 C");
    await expect(chip).toContainText("R$ 5,20");

    await market.getByRole("radio", { name: /BBDC3F, fracionário/ }).click();

    const toolbar = page.getByRole("toolbar", { name: "Gráfico de BBDC3F" });
    await expect(page.getByTestId("market")).toHaveText("fracionário");
    // Rótulo do ADR market-data-provenance §4 e de onde vem o resultado do dia.
    await expect(page.getByTestId("fractional-note")).toHaveText(
      "Fracionário — liquidez e último negócio podem diferir do lote padrão. A variação é contra o fechamento anterior do lote padrão (como na corretora); sua posição e o resultado do dia seguem pelo BBDC3 (lote padrão).",
    );
    await expect(toolbar).toContainText("13,61");
    await expect(page.getByRole("img", { name: /Gráfico de candles de BBDC3F \(fracionário\)/ })).toHaveAccessibleName(/2 candles de 1 min.*último R\$\s13,61/);
    // Mesmos indicadores do BBDC3 (pedido do investidor): 40 C e R$ 5,20, calculados pelo lote padrão (ADR-0006 §4).
    await expect(chip).toContainText("40 C");
    await expect(chip).toContainText("R$ 5,20");
    await expect(page.getByRole("img", { name: /Gráfico de candles/ })).toHaveAccessibleName(/Sua posição: 40 ações; resultado do dia \+R\$\s5,20/);
    expect(symbols).toContain("BBDC3F");

    await page.getByText("Ver os dados em tabela").click();
    await expect(page.getByRole("table", { name: /Candles de 1 min de BBDC3F/ }).getByRole("row")).toHaveCount(3);

    await market.getByRole("radio", { name: /BBDC3, lote padrão/ }).click();
    await expect(page.getByTestId("market")).toHaveText("lote padrão");
    await expect(page.getByTestId("fractional-note")).toHaveCount(0);
    await expect(chip).toContainText("R$ 5,20");
  });

  test("BBDC3F em 320 px: sem overflow e sem violação do axe", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await mockBars(page, barsFractional);
    await page.goto("/ativo");
    await page.getByRole("radio", { name: /BBDC3F, fracionário/ }).click();
    await expect(page.getByTestId("market")).toHaveText("fracionário");
    await expect(page.locator("canvas").first()).toBeVisible();

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(results.violations).toEqual([]);
  });

  test("contorno da tabela com cantos arredondados (--radius-md; rounded-lg sem token deixava os cantos retos)", async ({ page }) => {
    await page.goto("/ativo");
    await page.getByText("Ver os dados em tabela").click();

    const frame = page.getByRole("table", { name: /Candles de 1 min de BBDC3/ }).locator("xpath=../..");
    await expect(frame).toHaveCSS("border-top-left-radius", "10px");
    await expect(frame).toHaveCSS("border-bottom-right-radius", "10px");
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
    await expect(table.getByRole("row").nth(1).getByRole("cell").last()).toHaveText("25,00K");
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

  test("Resumo do dia como o app da corretora: ordem, valores do pregão e “Fechamento” só com o pregão encerrado (ticket 40)", async ({ page }) => {
    await page.goto("/ativo");
    const summary = page.getByRole("region", { name: "Como foi o dia de BBDC3?" });
    await expect(summary.getByRole("term")).toHaveText(["Fechamento anterior", "Abertura", "Máxima do dia", "Mínima do dia", "Preço atual", "Ações negociadas", "Volume financeiro (estimado)", "Negócios (Qtd. negociada)"]);
    await expect(summary.getByRole("definition")).toHaveText([/R\$\s13,42/, /R\$\s13,48/, /R\$\s13,63/, /R\$\s13,48/, /R\$\s13,55/, "161.800", /≈ R\$\s2,2\smi/, "8.151"]);

    // Depois do leilão de fechamento (qualidade “último fechamento”), o último preço vira o fechamento do dia.
    const quote = barsToday.quote!;
    await mockBars(page, { ...barsToday, quote: { ...quote, lastTrade: { ...quote.lastTrade!, dataQuality: "ULTIMO_FECHAMENTO" } } });
    await page.reload();
    await expect(summary.getByRole("term").nth(4)).toHaveText("Fechamento");
    await expect(page.getByTestId("ohlcv-day")).toContainText("Fch 13,55");

    // Missão Trust (11/11/2026): dado velho nunca é rotulado “atual”. Negócio DESATUALIZADO (ou sem negócio) ⇒ “Último”.
    for (const lastTrade of [{ ...quote.lastTrade!, dataQuality: "DESATUALIZADO" as const }, null]) {
      await mockBars(page, { ...barsToday, quote: { ...quote, lastTrade } });
      await page.reload();
      await expect(summary.getByRole("term").nth(4)).toHaveText("Último preço");
      await expect(page.getByTestId("ohlcv-day")).toContainText("Últ 13,55");
      await expect(page.getByTestId("ohlcv-day")).not.toContainText("Atual");
    }
  });

  test("Lista de ativos como a do Home Broker: BBDC3 e BBDC3F com as colunas da corretora e volume estimado com “≈”", async ({ page }) => {
    await page.goto("/ativo");
    const list = page.getByRole("table", { name: /Lista de ativos/ });
    await expect(list.getByRole("columnheader")).toHaveText([/Ativo/, /Preço/, /Var\. dia/, /Mínima/, /Máxima/, /Abertura/, /Fech\. anterior/, /Vol\. negociado/, /Ações negociadas/, /Qtd\. negociada/, /Data\/hora/]);
    const standard = list.getByRole("row").nth(1); // 1ª linha de dados: BBDC3 (ordem do Home Broker)
    await expect(standard.getByRole("cell")).toHaveText(["13,55", /\+0,97%/, "13,48", "13,63", "13,48", "13,42", /≈ R\$\s2,2\smi/, "161.800", "8.151", "10/11 10:19:42"]);
    await expect(list.getByRole("rowheader")).toHaveText(["BBDC3", "BBDC3F"]);
  });
});
