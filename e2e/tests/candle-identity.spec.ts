import type { BarsResponse } from "@bbdc/contracts";
import type { Page, Route } from "@playwright/test";
import { barsToday, expect, test } from "./fixtures.js";

// Auditoria temporal XP × MT5 × JFA (11/11/2026). A gravação do mesmo instante mostrou que MT5, XP e JFA rotulam o
// candle pelo INÍCIO do minuto: “13:32” = [13:32:00, 13:33:00). A “diferença de minutos” vista nos prints vinha do
// cursor da XP no espaço vazio à direita do último candle (ela rotula minutos futuros, com o último candle no cabeçalho).
// Aqui o JFA é obrigado a manter rótulo e OHLC do MESMO intervalo em qualquer posição do cursor.

/** Formato da sonda do gráfico (`apps/web/src/pages/asset/chart-probe.ts`; só dev e build `--mode e2e`). */
declare global {
  interface Window {
    __bbdcChartProbe?: {
      snapshot(): { firstIndex: number; lastIndex: number; lastBarIndex: number; visibleBars: number; emptySlotsRight: number; firstBarStart: string | null; lastBarStart: string | null; logicalFrom: number | null; logicalTo: number | null; barSpacing: number; rightOffset: number; paneWidth: number };
      xOfIndex(index: number): number | null;
      xOfStart(iso: string): number | null;
      startAtX(x: number): string | null;
    };
  }
}

type Bar = BarsResponse["bars"][number];
const SP = (hhmm: string) => new Date(`2026-11-11T${hhmm}:00.000-03:00`).toISOString();
/** Cada candle com OHLC e volume únicos (o centavo do fechamento = o minuto), para nenhum vizinho “bater por acaso”. */
const minute = (hhmm: string, base: number, volume: number): Bar => {
  const m = Number(hhmm.slice(3));
  const c = (cents: number) => (base + cents / 100).toFixed(2);
  return { start: SP(hhmm), open: c(m - 1), high: c(m + 2), low: c(m - 3), close: c(m), volume: String(volume) };
};
const LABELS = ["13:28", "13:29", "13:30", "13:31", "13:32", "13:33", "13:34", "13:35", "13:36"];
const standard = LABELS.map((l, i) => minute(l, 13, 101 + i * 11));
const fractional = LABELS.map((l, i) => minute(l, 12.5, 7 + i * 3));

const series = (symbol: "BBDC3" | "BBDC3F", bars: Bar[], last = bars.at(-1)!.close): BarsResponse => ({
  ...barsToday,
  symbol,
  market: symbol === "BBDC3F" ? "FRACIONARIO" : "LOTE_PADRAO",
  timeframe: "1m",
  bars,
  lastBarAt: bars.at(-1)!.start,
  quote: { ...barsToday.quote!, last, lastTrade: { ...barsToday.quote!.lastTrade!, price: last, marketTimestamp: SP("13:36") } },
  servedAt: SP("13:37"),
});

/** API sintética: cada símbolo devolve a própria série (nunca a do outro). `state` muda entre os ciclos de 2 s. */
async function serveBars(page: Page, state: { BBDC3: BarsResponse; BBDC3F: BarsResponse }) {
  await page.route("**/api/v1/bars**", (route: Route) => {
    const url = new URL(route.request().url());
    const symbol = url.searchParams.get("symbol") === "BBDC3F" ? "BBDC3F" : "BBDC3";
    return route.fulfill({ json: { ...state[symbol], timeframe: url.searchParams.get("timeframe") ?? "1m", range: url.searchParams.get("range") ?? "1D" } });
  });
}

const price = (decimal: string) => decimal.replace(".", ",");
interface Readout {
  label: string;
  ohlcv: string;
}
const expected = (bar: Bar) => `Abr ${price(bar.open)} Máx ${price(bar.high)} Mín ${price(bar.low)} Fch ${price(bar.close)} Vol ${bar.volume}`;

async function readout(page: Page): Promise<Readout | null> {
  const text = ((await page.getByTestId("ohlcv").textContent()) ?? "").replace(/\s+/g, " ");
  const match = /Candle (\d{2}:\d{2}): ?(Abr .*)$/.exec(text);
  // `textContent` junta os <span> sem espaço ("13,27Máx"): separa os campos antes de comparar.
  return match ? { label: match[1]!, ohlcv: match[2]!.replace(/(Abr|Máx|Mín|Fch|Vol)\s*/g, " $1 ").replace(/\s+/g, " ").trim() } : null;
}

/**
 * Espera a página mostrar a série pedida: o último preço exibido (13,36 no BBDC3; 12,86 no BBDC3F) difere entre as
 * séries — o horário do 1º candle não serve (as duas começam às 13:28). Revisão independente da sessão 17.
 */
const showsSeries = (page: Page, bars: Bar[]) => expect(page.getByTestId("quote-provenance").locator("..")).toContainText(price(bars.at(-1)!.close));

/**
 * Cursor do gráfico: mouse no PC; no celular, um dedo de verdade (CDP): toque LONGO abre o cursor do Lightweight Charts
 * e arrastar o leva pelos candles (toque simples não marca candle, como no app da corretora).
 */
interface Pointer {
  move: (x: number, y: number) => Promise<void>;
  /** Tira o cursor do gráfico (mouse sai; dedo solta e toca no título): o candle marcado fica no cabeçalho, como na corretora. */
  release: () => Promise<void>;
}
async function pointerFor(page: Page, mobile: boolean): Promise<Pointer> {
  if (!mobile) return { move: (x, y) => page.mouse.move(x, y), release: () => page.mouse.move(0, 0) };
  const cdp = await page.context().newCDPSession(page);
  let down = false;
  return {
    move: async (x, y) => {
      const touchPoints = [{ x, y }];
      if (!down) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints });
        await page.waitForTimeout(600); // toque longo
        down = true;
      } else {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints });
      }
    },
    release: async () => {
      if (down) await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      down = false;
      // Toque na margem lateral de 16 px (fora do gráfico e de qualquer botão), dentro da tela.
      const viewport = page.viewportSize()!;
      await page.touchscreen.tap(3, viewport.height / 2);
    },
  };
}

const frames = (page: Page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

/** Varre o gráfico da esquerda para a direita e lê o cabeçalho em cada posição; `stopAt` para no candle pedido. */
async function sweep(page: Page, mobile: boolean, stopAt?: string): Promise<Readout[]> {
  // O dedo só toca o que está na tela: no BBDC3F (parágrafo a mais) o meio do gráfico ficava abaixo da dobra do celular,
  // e um toque fora da tela virava o gesto de “voltar” do navegador.
  const chart = page.getByRole("img", { name: /Gráfico de candles/ });
  await chart.scrollIntoViewIfNeeded();
  const box = (await chart.boundingBox())!;
  const pointer = await pointerFor(page, mobile);
  const seen: Readout[] = [];
  try {
    for (let step = 1; step <= 99; step += 1) {
      await pointer.move(box.x + (box.width * step) / 100, box.y + box.height / 2);
      await frames(page);
      const r = await readout(page);
      if (r && seen.at(-1)?.label !== r.label) seen.push(r);
      if (stopAt && r?.label === stopAt) return seen;
    }
  } finally {
    await pointer.release();
  }
  if (stopAt) throw new Error(`candle ${stopAt} não encontrado`);
  return seen;
}

test.describe("identidade do candle: rótulo = OHLC do mesmo intervalo (auditoria XP × MT5 × JFA)", () => {
  // Nenhum erro de página enquanto o cursor/dedo anda pelo gráfico (uma exceção derruba a tela inteira).
  const pageErrors: string[] = [];
  test.beforeEach(({ page }) => {
    pageErrors.length = 0;
    page.on("pageerror", (error) => pageErrors.push(`${error.message}\n${error.stack ?? ""}`));
  });
  test.afterEach(() => {
    expect(pageErrors).toEqual([]);
  });
  test("BBDC3 1 min: em toda posição do cursor, “Candle HH:MM” mostra o OHLC do intervalo [HH:MM, HH:MM+1)", async ({ page }, info) => {
    await serveBars(page, { BBDC3: series("BBDC3", standard), BBDC3F: series("BBDC3F", fractional) });
    await page.goto("/ativo");
    await expect(page.locator("canvas").first()).toBeVisible();

    const seen = await sweep(page, info.project.name === "mobile");

    const byLabel = new Map(standard.map((b, i) => [LABELS[i]!, b]));
    for (const r of seen) expect(r.ohlcv, `candle ${r.label}`).toBe(expected(byLabel.get(r.label)!));
    expect(seen.map((r) => r.label)).toEqual(LABELS); // todos, em ordem, sem minuto inventado nem pulado
    // Cursor no vazio à direita do último candle (onde a XP rotula 13:37, 13:38…): o cabeçalho fica no ÚLTIMO candle real.
    expect((await readout(page))?.label).toBe("13:36");
  });

  test("o caso 13:32 → 13:33: o intervalo que começa às 13:32 nunca aparece com o OHLC do vizinho", async ({ page }, info) => {
    await serveBars(page, { BBDC3: series("BBDC3", standard), BBDC3F: series("BBDC3F", fractional) });
    await page.goto("/ativo");
    await expect(page.locator("canvas").first()).toBeVisible();

    const seen = await sweep(page, info.project.name === "mobile");
    const at = (label: string) => seen.find((r) => r.label === label)?.ohlcv;

    expect(at("13:32")).toBe(expected(standard[4]!)); // [16:32Z, 16:33Z)
    expect(at("13:32")).not.toBe(expected(standard[5]!)); // não é o candle que termina às 13:33
    expect(at("13:33")).toBe(expected(standard[5]!));
  });

  test("BBDC3F é outra série: o mesmo minuto 13:32 mostra o OHLC do fracionário, nunca o do lote padrão", async ({ page }, info) => {
    await serveBars(page, { BBDC3: series("BBDC3", standard), BBDC3F: series("BBDC3F", fractional) });
    await page.goto("/ativo");
    await page.getByRole("radio", { name: /BBDC3F, fracionário/ }).click();
    await expect(page.getByRole("img", { name: /Gráfico de candles/ })).toBeVisible();
    await expect(page.locator("canvas").first()).toBeVisible();

    const seen = await sweep(page, info.project.name === "mobile");
    const byLabel = new Map(fractional.map((b, i) => [LABELS[i]!, b]));

    for (const r of seen) expect(r.ohlcv, `BBDC3F ${r.label}`).toBe(expected(byLabel.get(r.label)!));
    expect(seen.find((r) => r.label === "13:32")?.ohlcv).not.toBe(expected(standard[4]!));
  });

  test("atualização de 2 s: o candle histórico marcado não é sobrescrito; o candle em formação marcado acompanha o negócio", async ({ page }, info) => {
    const state = { BBDC3: series("BBDC3", standard), BBDC3F: series("BBDC3F", fractional) };
    await serveBars(page, state);
    await page.goto("/ativo");
    await expect(page.locator("canvas").first()).toBeVisible();
    const markLabel = (label: string) => sweep(page, info.project.name === "mobile", label);

    // 1) Marca 13:32; chega um negócio novo no candle 13:36 (fechamento 13,36 → 13,31, mínima 13,31).
    await markLabel("13:32");
    const forming = { ...standard.at(-1)!, low: "13.31", close: "13.31" };
    state.BBDC3 = series("BBDC3", [...standard.slice(0, -1), forming], "13.31");
    await expect(page.getByTestId("quote-provenance").locator("..")).toContainText("13,31", { timeout: 6_000 }); // o ciclo de 2 s chegou
    expect((await readout(page))?.ohlcv).toBe(expected(standard[4]!)); // 13:32 intacto

    // 2) Marca o candle em formação: ele acompanha o negócio seguinte (13,31 → 13,39, máxima 13,39).
    await markLabel("13:36");
    expect((await readout(page))?.ohlcv).toBe(expected(forming));
    const next = { ...forming, high: "13.39", close: "13.39" };
    state.BBDC3 = series("BBDC3", [...standard.slice(0, -1), next], "13.39");
    await expect.poll(async () => (await readout(page))?.ohlcv, { timeout: 6_000 }).toBe(expected(next));
  });

  // Sessão 17 (12/11/2026): identidade medida pela API oficial do Lightweight Charts (sonda `__bbdcChartProbe`, só dev e
  // build `--mode e2e`), não por varredura de pixels nem pelo cabeçalho — que GRUDA no último candle em que o cursor
  // passou quando ele entra numa região sem dados (por isso não é função crescente de x).
  test("identidade por índice lógico: zoom, largura, altura, vazio à direita, 5 min, troca de ativo e recarga", async ({ page }, info) => {
    test.setTimeout(120_000);
    const mobile = info.project.name === "mobile";
    const five = [minute("13:25", 13.1, 501), minute("13:30", 13.1, 502), minute("13:35", 13.1, 503)];
    await page.route("**/api/v1/bars**", (route: Route) => {
      const url = new URL(route.request().url());
      const symbol = url.searchParams.get("symbol") === "BBDC3F" ? "BBDC3F" : "BBDC3";
      const timeframe = url.searchParams.get("timeframe") ?? "1m";
      const body = timeframe === "5m" ? series(symbol, five) : series(symbol, symbol === "BBDC3F" ? fractional : standard);
      return route.fulfill({ json: { ...body, timeframe, range: url.searchParams.get("range") ?? "1D" } });
    });
    await page.goto("/ativo");
    await expect(page.locator("canvas").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => Boolean(window.__bbdcChartProbe))).toBe(true);

    const chart = page.getByRole("img", { name: /Gráfico de candles/ });
    // Trocar o tempo ou a série recria o gráfico: por um instante não há sonda (null), nunca um número velho.
    const snapshot = async () => {
      const snap = await page.evaluate(() => window.__bbdcChartProbe?.snapshot() ?? null);
      expect(snap, "sonda do gráfico presente").not.toBeNull();
      return snap!;
    };
    const lastIndexNow = () => page.evaluate(() => window.__bbdcChartProbe?.snapshot().lastBarIndex ?? null);
    const label = (iso: string) => new Date(Date.parse(iso) - 3 * 3_600_000).toISOString().slice(11, 16);

    /** Cada candle visível: o centro do índice lógico i dá o mesmo início na escala de tempo e no cabeçalho, com o OHLC dele. */
    const checkIdentity = async (condition: string, bars: Bar[]) => {
      await frames(page);
      const snap = await snapshot();
      expect(snap.visibleBars, `${condition}: candles na tela`).toBeGreaterThan(0);
      expect(snap.lastBarIndex, condition).toBe(bars.length - 1);
      await chart.scrollIntoViewIfNeeded();
      const box = (await chart.boundingBox())!;
      const pointer = await pointerFor(page, mobile);
      try {
        for (let i = snap.firstIndex; i <= snap.lastIndex; i += 1) {
          const x = (await page.evaluate((index) => window.__bbdcChartProbe!.xOfIndex(index), i))!;
          expect(await page.evaluate((px) => window.__bbdcChartProbe!.startAtX(px), x), `${condition} · índice ${i} na escala`).toBe(bars[i]!.start);
          await pointer.move(box.x + x, box.y + box.height / 2);
          await frames(page);
          expect(await readout(page), `${condition} · índice ${i} no cabeçalho`).toEqual({ label: label(bars[i]!.start), ohlcv: expected(bars[i]!) });
        }
      } finally {
        await pointer.release();
      }
      return snap;
    };

    /** Vazio à direita: a escala não tem horário ali (nada de minuto futuro) e o cabeçalho mantém o último candle VISITADO. */
    const checkEmptyRight = async (bars: Bar[]) => {
      const snap = await snapshot();
      await chart.scrollIntoViewIfNeeded();
      const box = (await chart.boundingBox())!;
      const xOf = (index: number) => page.evaluate((i) => window.__bbdcChartProbe!.xOfIndex(i), index);
      const cases: Array<[from: number, steps: number]> = [
        [snap.lastBarIndex, 1],
        [snap.lastBarIndex, 2],
        [snap.lastBarIndex, 4],
        [Math.floor(snap.lastBarIndex / 2), 2], // do meio direto para o vazio: fica o candle do MEIO, não o último
      ];
      for (const [from, steps] of cases) {
        const x = (await xOf(snap.lastBarIndex + steps))!;
        expect(x, `${steps} posição(ões) à direita dentro do painel`).toBeLessThan(snap.paneWidth);
        expect(await page.evaluate((px) => window.__bbdcChartProbe!.startAtX(px), x), `${steps} à direita: sem horário inventado`).toBeNull();
        const pointer = await pointerFor(page, mobile);
        try {
          await pointer.move(box.x + (await xOf(from))!, box.y + box.height / 2);
          await frames(page);
          await pointer.move(box.x + x, box.y + box.height / 2);
          await frames(page);
          // O Lightweight Charts não informa candle no vazio ⇒ o cabeçalho FICA no candle visitado (mouse e dedo).
          // (Antes da correção do modo de rastreio, o dedo parecia “ir ao último candle”: era o defeito.)
          expect((await readout(page))?.label, `do índice ${from} para ${steps} à direita`).toBe(label(bars[from]!.start));
        } finally {
          await pointer.release();
        }
      }
      await info.attach(`vazio-a-direita-${info.project.name}.png`, { body: await chart.screenshot(), contentType: "image/png" });
    };

    const initial = await checkIdentity("inicial", standard);
    expect([initial.firstIndex, initial.lastIndex, initial.visibleBars, initial.emptySlotsRight]).toEqual([0, 8, 9, 6]);
    expect(initial.rightOffset).toBe(6);
    await checkEmptyRight(standard);

    if (!mobile) {
      const wheel = async (deltaY: number) => {
        const box = (await chart.boundingBox())!;
        await page.mouse.move(box.x + box.width * 0.6, box.y + box.height / 2);
        for (let i = 0; i < 3; i += 1) await page.mouse.wheel(0, deltaY);
        await frames(page);
        await page.mouse.move(0, 0);
      };
      await wheel(-300);
      const zoomedIn = await checkIdentity("zoom aproximado", standard);
      expect(zoomedIn.barSpacing, "aproximar aumenta o espaçamento").toBeGreaterThan(initial.barSpacing);
      await wheel(900);
      const zoomedOut = await checkIdentity("zoom afastado", standard);
      expect(zoomedOut.barSpacing, "afastar diminui o espaçamento").toBeLessThan(zoomedIn.barSpacing);
      for (const [width, height] of [[900, 900], [1600, 900], [1280, 520]] as const) {
        await page.setViewportSize({ width, height });
        const resized = await checkIdentity(`janela ${width}×${height}`, standard);
        expect(resized.paneWidth, `largura útil em ${width} px`).toBeGreaterThan(0);
      }
    }

    await page.getByLabel("Tempo do candle").selectOption("5m");
    await expect.poll(lastIndexNow).toBe(2);
    await checkIdentity("5 minutos", five);
    await page.getByLabel("Tempo do candle").selectOption("1m");
    await expect.poll(lastIndexNow).toBe(standard.length - 1);

    // Gráfico desmontado e recriado (troca de série) e página recarregada: a sonda volta e a identidade continua.
    await page.getByRole("radio", { name: /BBDC3F, fracionário/ }).click();
    await showsSeries(page, fractional);
    await checkIdentity("BBDC3F recriado", fractional);
    await page.getByRole("radio", { name: /^BBDC3, lote padrão/ }).click();
    await showsSeries(page, standard);
    await checkIdentity("BBDC3 de volta", standard);
    await page.reload();
    await expect.poll(() => page.evaluate(() => Boolean(window.__bbdcChartProbe))).toBe(true);
    await checkIdentity("depois de recarregar", standard);
  });

  // Defeito achado na sessão 17 (12/11/2026), só no celular: o Lightweight Charts abre o cursor no toque longo em
  // “modo de rastreio” e, no padrão (`exitMode: OnNextTap`), só sai dele com um toque NO gráfico. Tocar o botão do
  // ativo é fora do gráfico; com os dados do outro ativo em cache o MESMO gráfico recebe `setData` e continua em
  // rastreio: o dedo seguinte move o cursor RELATIVO à posição antiga (para o vazio) e nenhum candle é marcado.
  test("celular: depois de usar o cursor e trocar de ativo, o dedo sobre um candle marca ESSE candle", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "o modo de rastreio é só do toque");
    await serveBars(page, { BBDC3: series("BBDC3", standard), BBDC3F: series("BBDC3F", fractional) });
    await page.goto("/ativo");
    await showsSeries(page, standard);
    await page.getByRole("radio", { name: /BBDC3F, fracionário/ }).tap();
    await showsSeries(page, fractional);
    const chart = page.getByRole("img", { name: /Gráfico de candles/ });
    const touchAt = async (index: number) => {
      await chart.scrollIntoViewIfNeeded();
      const box = (await chart.boundingBox())!;
      const x = (await page.evaluate((i) => window.__bbdcChartProbe!.xOfIndex(i), index))!;
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + x, y: box.y + box.height / 2 }] });
      await page.waitForTimeout(600); // toque longo
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: box.x + x + 1, y: box.y + box.height / 2 }] });
      await frames(page);
      const shown = await readout(page);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await cdp.detach();
      return shown;
    };
    expect(await touchAt(6), "BBDC3F, 1º toque").toEqual({ label: "13:34", ohlcv: expected(fractional[6]!) });
    await page.getByRole("radio", { name: /^BBDC3, lote padrão/ }).tap(); // dados em cache: mesmo gráfico, setData
    await showsSeries(page, standard);
    expect(await touchAt(2), "BBDC3 depois da troca").toEqual({ label: "13:30", ohlcv: expected(standard[2]!) });
    expect(await touchAt(5), "segundo toque no mesmo gráfico").toEqual({ label: "13:33", ohlcv: expected(standard[5]!) });
  });

  test.describe("tela de alta densidade (deviceScaleFactor 2)", () => {
    test.use({ deviceScaleFactor: 2 });
    test("cada índice lógico continua com o próprio horário e OHLC", async ({ page }, info) => {
      test.skip(info.project.name === "mobile", "o Pixel 7 do projeto celular já roda com escala 2,625");
      await serveBars(page, { BBDC3: series("BBDC3", standard), BBDC3F: series("BBDC3F", fractional) });
      await page.goto("/ativo");
      await expect.poll(() => page.evaluate(() => Boolean(window.__bbdcChartProbe))).toBe(true);
      const box = (await page.getByRole("img", { name: /Gráfico de candles/ }).boundingBox())!;
      for (let i = 0; i < standard.length; i += 1) {
        const x = (await page.evaluate((index) => window.__bbdcChartProbe!.xOfIndex(index), i))!;
        expect(await page.evaluate((px) => window.__bbdcChartProbe!.startAtX(px), x)).toBe(standard[i]!.start);
        await page.mouse.move(box.x + x, box.y + box.height / 2);
        await frames(page);
        expect((await readout(page))?.ohlcv, `índice ${i}`).toBe(expected(standard[i]!));
      }
    });
  });

  test("um candle só (dados insuficientes para janela): ele é identificado e o vazio não ganha horário", async ({ page }, info) => {
    await serveBars(page, { BBDC3: series("BBDC3", [standard[0]!]), BBDC3F: series("BBDC3F", [fractional[0]!]) });
    await page.goto("/ativo");
    await expect.poll(() => page.evaluate(() => Boolean(window.__bbdcChartProbe))).toBe(true);
    const snap = await page.evaluate(() => window.__bbdcChartProbe!.snapshot());
    expect([snap.lastBarIndex, snap.visibleBars, snap.firstBarStart]).toEqual([0, 1, standard[0]!.start]);
    const x = (await page.evaluate(() => window.__bbdcChartProbe!.xOfIndex(0)))!;
    expect(await page.evaluate((px) => window.__bbdcChartProbe!.startAtX(px), x)).toBe(standard[0]!.start);
    expect(await page.evaluate(() => window.__bbdcChartProbe!.startAtX(window.__bbdcChartProbe!.xOfIndex(2)!))).toBeNull();
    const chart = page.getByRole("img", { name: /Gráfico de candles/ });
    await chart.scrollIntoViewIfNeeded();
    const box = (await chart.boundingBox())!;
    const pointer = await pointerFor(page, info.project.name === "mobile");
    try {
      await pointer.move(box.x + x, box.y + box.height / 2);
      await frames(page);
      expect(await readout(page)).toEqual({ label: "13:28", ohlcv: expected(standard[0]!) });
    } finally {
      await pointer.release();
    }
  });

  // Defeito achado nesta auditoria (11/11/2026): trocar BBDC3 ↔ BBDC3F desmonta o gráfico enquanto o Lightweight Charts
  // ainda tem desenho/redimensionamento agendado ⇒ “Object is disposed” sem tratamento na página (intermitente no build).
  test("troca rápida BBDC3 ↔ BBDC3F (resposta lenta da série nova) não deixa erro na página e termina na série certa", async ({ page }) => {
    const state = { BBDC3: series("BBDC3", standard), BBDC3F: series("BBDC3F", fractional) };
    await page.route("**/api/v1/bars**", async (route: Route) => {
      const url = new URL(route.request().url());
      const symbol = url.searchParams.get("symbol") === "BBDC3F" ? "BBDC3F" : "BBDC3";
      await new Promise((resolve) => setTimeout(resolve, 150));
      await route.fulfill({ json: { ...state[symbol], timeframe: url.searchParams.get("timeframe") ?? "1m", range: url.searchParams.get("range") ?? "1D" } }).catch(() => {});
    });
    await page.goto("/ativo");
    await expect(page.locator("canvas").first()).toBeVisible();
    const standardChip = page.getByRole("radio", { name: /^BBDC3, lote padrão/ });
    const fractionalChip = page.getByRole("radio", { name: /BBDC3F, fracionário/ });

    for (let i = 0; i < 6; i += 1) {
      await fractionalChip.click();
      await page.waitForTimeout(40 + i * 30);
      await standardChip.click();
      await page.waitForTimeout(40 + i * 30);
    }
    await fractionalChip.click();
    await expect(page.locator("canvas").first()).toBeVisible();
    await page.waitForTimeout(500); // quadros pendentes de desenho
    await expect(page.getByTestId("ohlcv-day")).toBeVisible();
    // A asserção de “nenhum erro de página” (afterEach) é o critério principal deste teste.
  });
});
