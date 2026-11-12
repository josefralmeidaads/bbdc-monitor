import { barsResponseSchema, type BarsResponse } from "@bbdc/contracts";
import type { Route } from "@playwright/test";
import { barsToday, expect, test } from "./fixtures.js";

// Virada de pregão 11/11 → 12/11/2026 (sessão 18), com os valores REAIS conferidos no MT5 e no banco:
// último candle de 11/11 = 17:54 (leilão das 18:05 somado nele), último negócio 18:05:54 a 13,29; 1º negócio de 12/11
// às 10:03:47 ⇒ 1º candle 10:03 = 13,18/13,18/13,12/13,12, 83.100 ações (nenhum candle antes das 10:03).
// Posição 75 (40 de 06/11 + 35 compradas em 11/11 a 13,54): DR-07 v2 de 11/11 = 75 × 13,29 − 40 × 13,31 − 473,90 = −9,55
// (referência 13,42 = (40 × 13,31 + 473,90) / 75); em 12/11, referência = fechamento 13,29 ⇒ 75 × (13,12 − 13,29) = −12,75.

type Bar = BarsResponse["bars"][number];
const at = (iso: string) => new Date(iso).toISOString();
const bar = (start: string, open: string, high: string, low: string, close: string, volume: string): Bar => ({ start: at(start), open, high, low, close, volume });

const day11 = [bar("2026-11-11T17:52:00-03:00", "13.27", "13.28", "13.27", "13.27", "9800"), bar("2026-11-11T17:53:00-03:00", "13.28", "13.28", "13.27", "13.27", "10200"), bar("2026-11-11T17:54:00-03:00", "13.27", "13.29", "13.27", "13.29", "1159200")];
const first12 = bar("2026-11-12T10:03:00-03:00", "13.18", "13.18", "13.12", "13.12", "83100");
const first12F = bar("2026-11-12T10:02:00-03:00", "13.21", "13.29", "13.11", "13.11", "6550");

const closed11: BarsResponse = barsResponseSchema.parse({
  ...barsToday,
  symbol: "BBDC3",
  market: "LOTE_PADRAO",
  bars: day11,
  lastBarAt: day11.at(-1)!.start,
  quote: {
    ...barsToday.quote!,
    last: "13.29",
    lastTrade: { price: "13.29", marketTimestamp: at("2026-11-11T18:05:54-03:00"), quoteAgeSeconds: 57_000, dataQuality: "ATRASADO" },
    session: { ...barsToday.quote!.session, date: "2026-11-11", previousClose: "13.31", open: "13.45", high: "13.60", low: "13.25", close: "13.29" },
  },
  position: { quantity: 75, reference: "13.42", dayResult: "-9.55", dayPct: "-0.95", sessionDate: "2026-11-11" },
  servedAt: at("2026-11-12T10:01:00-03:00"),
});

const open12: BarsResponse = barsResponseSchema.parse({
  ...closed11,
  bars: [...day11, first12],
  lastBarAt: first12.start,
  quote: {
    ...closed11.quote!,
    last: "13.12",
    lastTrade: { price: "13.12", marketTimestamp: at("2026-11-12T10:03:48-03:00"), quoteAgeSeconds: 1, dataQuality: "ATRASADO" },
    session: { ...closed11.quote!.session, date: "2026-11-12", previousClose: "13.29", open: "13.18", high: "13.18", low: "13.12", close: "13.12" },
  },
  position: { quantity: 75, reference: "13.29", dayResult: "-12.75", dayPct: "-1.28", sessionDate: "2026-11-12" },
  servedAt: at("2026-11-12T10:03:50-03:00"),
});

test.describe("virada de pregão 11/11 → 12/11 sem F5 (valores reais)", () => {
  test("antes do 1º negócio mostra 11/11 com a data; o 1º candle real de 12/11 entra sozinho e o chip passa a ser do dia", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-11-12T10:01:00-03:00"));
    const state = { BBDC3: closed11, BBDC3F: { ...closed11, symbol: "BBDC3F", market: "FRACIONARIO" } as BarsResponse };
    const sinceSeen: string[] = [];
    await page.route("**/api/v1/bars**", (route: Route) => {
      const url = new URL(route.request().url());
      const symbol = url.searchParams.get("symbol") === "BBDC3F" ? "BBDC3F" : "BBDC3";
      const since = url.searchParams.get("since");
      if (since) sinceSeen.push(since);
      const body = state[symbol];
      // Imita a API em 1 min (apps/api/src/bars.ts: do candle de `since` em diante); a regra da API em si é coberta
      // pelos testes de integração, não por este mock.
      const bars = since ? body.bars.filter((b) => b.start >= since) : body.bars;
      return route.fulfill({ json: { ...body, bars, timeframe: url.searchParams.get("timeframe") ?? "1m", range: url.searchParams.get("range") ?? "5D" } });
    });
    await page.goto("/ativo");
    const probeLast = () => page.evaluate(() => window.__bbdcChartProbe?.snapshot().lastBarStart ?? null);
    const chip = page.getByTestId("position-line");

    // 10:01, nenhum negócio em 12/11: último histórico disponível, com a data do pregão; nada inventado.
    await expect.poll(probeLast).toBe(day11.at(-1)!.start);
    await expect(chip).toHaveText(/75 C · 11\/11\s*−R\$\s9,55$/);
    await expect(page.getByTestId("ohlcv-day")).toContainText("11/11");

    // 10:03:50: chega o 1º candle real (o incremento de 2 s pede `since` = 11/11 17:54).
    state.BBDC3 = open12;
    await expect.poll(probeLast, { timeout: 6_000 }).toBe(first12.start);
    expect(sinceSeen).toContain(day11.at(-1)!.start);
    // Depois de incorporado, o incremento seguinte já pede a partir do candle NOVO (o `since` avançou para 12/11).
    await expect.poll(() => sinceSeen.at(-1), { timeout: 6_000 }).toBe(first12.start);
    await expect(chip).toHaveText(/^75 C\s*−R\$\s12,75$/);
    await expect(page.getByTestId("ohlcv-day")).toContainText("12/11");
    // Histórico de 11/11 continua lá, na mesma identidade (nenhum candle movido ou apagado).
    const snap = await page.evaluate(() => window.__bbdcChartProbe!.snapshot());
    expect(snap.lastBarIndex).toBe(day11.length);
    expect(await page.evaluate((i) => window.__bbdcChartProbe!.startAtX(window.__bbdcChartProbe!.xOfIndex(i)!), day11.length - 1)).toBe(day11.at(-1)!.start);

    // BBDC3F ainda sem negócio em 12/11 (neste cenário): série própria, último candle de 11/11, nenhum candle artificial.
    await page.getByRole("radio", { name: /BBDC3F, fracionário/ }).click();
    await expect.poll(probeLast).toBe(day11.at(-1)!.start);
  });

  test("BBDC3F negociou às 10:02 e o BBDC3 ainda não: o chip continua com a data de 11/11 (posição é do lote padrão)", async ({ page }) => {
    // 11/11 real: 1º negócio do BBDC3F 10:02, do BBDC3 10:08. O resumo do fracionário já é de hoje; a posição, não.
    await page.clock.setFixedTime(new Date("2026-11-12T10:02:30-03:00"));
    const fractionalOpen = barsResponseSchema.parse({
      ...closed11,
      symbol: "BBDC3F",
      market: "FRACIONARIO",
      bars: [...day11, first12F],
      lastBarAt: first12F.start,
      quote: { ...closed11.quote!, last: "13.21", lastTrade: null, session: { ...closed11.quote!.session, date: "2026-11-12", previousClose: "13.29", open: "13.21", high: "13.29", low: "13.11", close: "13.11" } },
    });
    await page.route("**/api/v1/bars**", (route: Route) => {
      const url = new URL(route.request().url());
      const body = url.searchParams.get("symbol") === "BBDC3F" ? fractionalOpen : closed11;
      return route.fulfill({ json: { ...body, timeframe: url.searchParams.get("timeframe") ?? "1m", range: url.searchParams.get("range") ?? "5D" } });
    });
    await page.goto("/ativo");
    await page.getByRole("radio", { name: /BBDC3F, fracionário/ }).click();
    await expect(page.getByTestId("ohlcv-day")).toContainText("12/11");
    await expect(page.getByTestId("position-line")).toHaveText(/75 C · 11\/11\s*−R\$\s9,55$/);
  });
});
