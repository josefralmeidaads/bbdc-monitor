import type { BarDto, BarsResponse } from "@bbdc/contracts";
import {
  AreaSeries,
  BarSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  TrackingModeExitMode,
  type AutoscaleInfo,
  type IChartApi,
  type IPriceLine,
  type ISeriesApi,
  type IPanePrimitive,
  type IPrimitivePaneView,
  type ISeriesPrimitive,
  type PaneAttachedParameter,
  type MouseEventParams,
  type SeriesType,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { Wallet } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatBrl } from "../../format.js";
import { bodyTrend, isDoji, trendAt, type CandleTrend } from "./candle-trend.js";
import { chartProbeEnabled, createChartProbe } from "./chart-probe.js";
import { crosshairTime, tickMarkTime, toChartTime } from "./chart-time.js";
import { lastPriceTagColors, mixHex, tagDark } from "./last-price-tag.js";
import type { HoverStore } from "./hover-store.js";

export type ChartKind = "candle" | "line" | "area" | "bar";
type Position = NonNullable<BarsResponse["position"]>;

export interface PriceChartProps {
  bars: readonly BarDto[];
  kind: ChartKind;
  /** Muda quando o tempo do candle muda: só então o gráfico volta para os candles mais recentes. */
  viewKey: string;
  /** Custo médio (string decimal) para a linha tracejada; `null` = sem linha. */
  averageCost: string | null;
  /**
   * Botão “Custo médio” (12/11/2026): ligado = linha desenhada E dentro da escala; desligado = sem linha. Antes o botão
   * só puxava a escala e a linha ficava sempre desenhada — com o preço perto do custo, o clique não mudava nada.
   */
  showCost: boolean;
  /** Linha da posição do dia (fechamento anterior) com o chip “40 C · resultado”, como no Home Broker. */
  position: Position | null;
  /** “dd/mm” do pregão do resultado quando NÃO é o de hoje (o chip diz de quando é); `null` no pregão do dia. */
  positionSession?: string | null;
  /** Barra sob o cursor/toque; `null` = saiu do gráfico (volta para a última). */
  hover: HoverStore;
}

/**
 * Exceção à regra “nunca Number() com dinheiro” (DR-01): o canvas só aceita `number` para desenhar.
 * Nenhum cálculo de valor sai daqui; os números exibidos em texto vêm das strings da API.
 */
const toPlot = (decimal: string) => Number.parseFloat(decimal);
/** Eixo e etiquetas com 2 casas, como o Home Broker e o MT5 (o papel anda de 1 centavo; prints de 10/11/2026). */
const priceText = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface Palette {
  sheet: string;
  ground: string;
  ink: string;
  onPrimary: string;
  gain: string;
  ruleStrong: string;
  ink2: string;
  ink3: string;
  rule: string;
  up: string;
  down: string;
  link: string;
}

/** Cores só de `tokens.css` (ADR-0009): lidas do tema ativo e relidas quando ele muda. */
function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement);
  const cssVar = (name: string) => css.getPropertyValue(name).trim();
  return { sheet: cssVar("--sheet"), ground: cssVar("--ground"), ink: cssVar("--ink"), onPrimary: cssVar("--on-primary"), gain: cssVar("--gain"), ruleStrong: cssVar("--rule-strong"), ink2: cssVar("--ink-2"), ink3: cssVar("--ink-3"), rule: cssVar("--rule"), up: cssVar("--chart-up"), down: cssVar("--chart-down"), link: cssVar("--link") };
}

function usePalette(): Palette {
  const [palette, setPalette] = useState(readPalette);
  useEffect(() => {
    const refresh = () => setPalette(readPalette());
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    media.addEventListener("change", refresh);
    return () => {
      observer.disconnect();
      media.removeEventListener("change", refresh);
    };
  }, []);
  return palette;
}

/**
 * Índice a partir do qual `next` difere do que já foi desenhado, quando a mudança é só na cauda (o candle corrente
 * mudou e/ou nasceram candles depois dele) — o caso do incremento de 2 s. `null` = histórico diferente: redesenhar tudo.
 */
function tailFrom(previous: readonly BarDto[] | null, next: readonly BarDto[]): number | null {
  if (!previous || previous.length === 0 || next.length < previous.length || next[0]?.start !== previous[0]?.start) return null;
  const last = previous.length - 1;
  // A busca completa de 5 min traz objetos novos: compara o conteúdo, para uma correção antiga redesenhar tudo.
  const same = (a: BarDto, b: BarDto) => a === b || (a.start === b.start && a.open === b.open && a.high === b.high && a.low === b.low && a.close === b.close && a.volume === b.volume);
  for (let i = 0; i < last; i++) if (!same(previous[i]!, next[i]!)) return null;
  return next[last]?.start === previous[last]!.start ? last : null;
}

/** Fonte das etiquetas do eixo desenhadas por nós (a mesma do app). */
const tagFont = () => `600 12px ${getComputedStyle(document.body).fontFamily}`;
const isOhlc = (kind: ChartKind) => kind === "candle" || kind === "bar";
/** Desmontagem: o efeito do gráfico pode já ter removido tudo, e aí a biblioteca lança erro — ignorável. */
function whenAlive(cleanup: () => void): void {
  try {
    cleanup();
  } catch {
    /* gráfico já removido */
  }
}
/** Texto da etiqueta direto da string da API, com as 2 casas do eixo: "13.42" ⇒ "13,42" (DR-01: texto nunca de float). */
function axisText(decimal: string): string {
  const [int = "0", frac = ""] = decimal.split(".");
  return `${int},${frac.padEnd(2, "0").slice(0, 2)}`;
}
/** Cor de cada direção (`candleTrend`): doji/estável é a tinta neutra, como o traço branco/cinza do Home Broker. */
const trendColor = (trend: CandleTrend, p: Palette) => ({ up: p.up, down: p.down, flat: p.ink2 })[trend];
/** Fundo verde escuro das etiquetas da posição: mesmo 15% do chip HTML (`color-mix(var(--gain) 15%, var(--sheet))`). */
const POSITION_TINT = 0.15;


function chartColors(p: Palette) {
  return {
    layout: { background: { type: ColorType.Solid, color: p.sheet }, textColor: p.ink3 },
    grid: { vertLines: { visible: false }, horzLines: { color: `${p.rule}99` } },
    crosshair: {
      // Como o Home Broker: linhas sólidas claras e etiquetas no eixo.
      vertLine: { color: p.ink3, style: LineStyle.Solid, width: 1 as const, labelBackgroundColor: tagDark(p) },
      horzLine: { color: p.ink2, style: LineStyle.Solid, width: 1 as const, labelVisible: false },
    },
  };
}

function seriesColors(kind: ChartKind, p: Palette) {
  switch (kind) {
    case "candle":
      // Corpos cheios verde/vermelho. A cor não está sozinha: OHLCV, legenda e tabela dizem o mesmo.
      return { upColor: p.up, downColor: p.down, borderVisible: false, wickUpColor: p.up, wickDownColor: p.down };
    case "bar":
      return { upColor: p.up, downColor: p.down, thinBars: false };
    case "line":
      return { color: p.link, lineWidth: 2 as const };
    case "area":
      return { lineColor: p.link, topColor: `${p.link}55`, bottomColor: `${p.link}05`, lineWidth: 2 as const };
  }
}

function addPriceSeries(chart: IChartApi, kind: ChartKind, p: Palette): ISeriesApi<SeriesType> {
  const definition = { candle: CandlestickSeries, bar: BarSeries, line: LineSeries, area: AreaSeries }[kind];
  return chart.addSeries(definition as typeof CandlestickSeries, seriesColors(kind, p));
}

/**
 * Etiqueta com ponta no eixo de preço, como no Home Broker (a biblioteca só faz retângulo): usada no último preço
 * (cor do último candle) e no cursor (cinza). A altura é calculada na hora de pintar, depois da escala.
 */
class AxisTag implements ISeriesPrimitive<Time> {
  /** O cursor fica por cima das outras etiquetas (`top`); último preço e posição embaixo (`normal`). */
  constructor(private readonly layer: "normal" | "top" = "normal") {}
  private series: ISeriesApi<SeriesType> | null = null;
  private requestUpdate: (() => void) | null = null;
  private value: { price: number; text: string; color: string; textColor: string; font: string; tip?: boolean; tipColor?: string } | null = null;
  private readonly view: IPrimitivePaneView = {
    zOrder: () => this.layer,
    renderer: () => ({
      draw: (target) => {
        const v = this.value;
        const y = v && this.series?.priceToCoordinate(v.price);
        if (!v || y === null || y === undefined) return;
        target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
          const h = 18;
          const tip = v.tip === false ? 0 : 6;
          const top = Math.round(y - h / 2);
          const right = mediaSize.width - 1;
          ctx.beginPath();
          ctx.moveTo(0, tip ? y : top);
          ctx.lineTo(tip, top);
          ctx.lineTo(right - 3, top);
          ctx.arcTo(right, top, right, top + 3, 3);
          ctx.lineTo(right, top + h - 3);
          ctx.arcTo(right, top + h, right - 3, top + h, 3);
          ctx.lineTo(tip, top + h);
          ctx.closePath();
          ctx.fillStyle = v.color;
          ctx.fill();
          if (tip && v.tipColor) {
            // Seta com cor própria (último preço, ticket 43): direção do mercado; a caixa fica com a cor dela.
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(tip + 1, top);
            ctx.lineTo(tip + 1, top + h);
            ctx.closePath();
            ctx.fillStyle = v.tipColor;
            ctx.fill();
          }
          ctx.font = v.font;
          ctx.fillStyle = v.textColor;
          ctx.textBaseline = "middle";
          ctx.fillText(v.text, tip + 4, y + 0.5);
        });
      },
    }),
  };
  attached({ series, requestUpdate }: { series: ISeriesApi<SeriesType>; requestUpdate: () => void }) {
    this.series = series;
    this.requestUpdate = requestUpdate;
  }
  detached() {
    this.series = null;
    this.requestUpdate = null;
  }
  set(value: AxisTag["value"]) {
    this.value = value;
    this.requestUpdate?.();
  }
  priceAxisViews() {
    return [];
  }
  priceAxisPaneViews() {
    return [this.view];
  }
}

/**
 * Primitiva do painel: roda a cada pintura, depois que a escala de preço é recalculada (arrastar, zoom, dado novo),
 * e devolve a altura (px) de um preço. Mantém o chip HTML colado na linha sem estado React.
 */
class PriceAnchor implements IPanePrimitive<Time> {
  constructor(
    private readonly series: ISeriesApi<SeriesType>,
    private readonly price: number,
    private readonly place: (y: number | null) => void,
  ) {}
  attached({ requestUpdate }: PaneAttachedParameter<Time>) {
    requestUpdate(); // sem isso o chip esperaria o próximo dado ou arraste para aparecer
  }
  detached() {
    this.place(null);
  }
  updateAllViews() {
    this.place(this.series.priceToCoordinate(this.price));
  }
}

export default function PriceChart({ bars, kind, viewKey, averageCost, showCost, position, positionSession = null, hover }: PriceChartProps) {
  const container = useRef<HTMLDivElement>(null);
  const chip = useRef<HTMLDivElement>(null);
  const palette = usePalette();
  const paletteRef = useRef(palette);
  paletteRef.current = palette;
  const [chart, setChart] = useState<IChartApi | null>(null);
  // A série guarda o próprio tipo: na troca, os efeitos nunca mandam dado de candle para a série de linha.
  const [priceSeries, setPriceSeries] = useState<{ api: ISeriesApi<SeriesType>; kind: ChartKind } | null>(null);
  const series = priceSeries?.api ?? null;
  const seriesKind = priceSeries?.kind ?? null;
  const [volume, setVolume] = useState<ISeriesApi<"Histogram"> | null>(null);
  const byTime = useMemo(() => new Map(bars.map((b) => [toChartTime(b.start), b])), [bars]);
  const byTimeRef = useRef(byTime);
  byTimeRef.current = byTime;
  const hoverRef = useRef(hover);
  hoverRef.current = hover;
  const fittedFor = useRef<string | null>(null);
  /** O que já está desenhado: decide entre `update` (só a cauda mudou) e `setData` (histórico novo). */
  const drawn = useRef<{ series: ISeriesApi<SeriesType>; bars: readonly BarDto[]; palette: Palette } | null>(null);

  /** Linhas de preço desenhadas pelo app (só para a sonda de diagnóstico). */
  const priceLinesRef = useRef<string[]>([]);
  const barsRef = useRef(bars);
  barsRef.current = bars;
  // Sonda de diagnóstico (só dev e build `--mode e2e`; fora do build do celular): números da escala de tempo.
  useEffect(() => {
    if (!chartProbeEnabled || !chart) return;
    const probe = createChartProbe(chart, () => barsRef.current.map((b) => b.start), () => priceLinesRef.current);
    window.__bbdcChartProbe = probe;
    return () => {
      probe.dispose();
      if (window.__bbdcChartProbe === probe) delete window.__bbdcChartProbe;
    };
  }, [chart]);

  // Um gráfico por montagem: tema, tipo e dados mudam por `applyOptions`/`setData`, sem recriar o canvas.
  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const created = createChart(element, {
      ...chartColors(paletteRef.current),
      autoSize: true,
      layout: { ...chartColors(paletteRef.current).layout, fontFamily: getComputedStyle(document.body).fontFamily, attributionLogo: false }, // atribuição em texto (AssetPage)
      rightPriceScale: { borderVisible: false },
      timeScale: {
        borderVisible: false,
        timeVisible: true,
        secondsVisible: false,
        rightOffset: 6,
        minBarSpacing: 2,
        tickMarkFormatter: tickMarkTime,
      },
      crosshair: { ...chartColors(paletteRef.current).crosshair, mode: CrosshairMode.Normal },
      // Celular (sessão 17): o toque longo abre o cursor em “modo de rastreio”; no padrão (OnNextTap) ele só termina
      // num toque NO gráfico, e o próximo dedo movia o cursor relativo à posição antiga — depois de trocar de ativo
      // (botão fora do gráfico, mesmo gráfico com setData) o dedo sobre um candle não o marcava. Soltar o dedo encerra;
      // o candle marcado FICA no cabeçalho (o hover só muda quando o cursor aponta um candle).
      trackingMode: { exitMode: TrackingModeExitMode.OnTouchEnd },
      localization: { locale: "pt-BR", priceFormatter: (value: number) => priceText.format(value), timeFormatter: crosshairTime },
    });
    const histogram = created.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "volume", lastValueVisible: false, priceLineVisible: false });
    // Volume na faixa de baixo (14% da altura), visível sem disputar com o preço.
    histogram.priceScale().applyOptions({ scaleMargins: { top: 0.86, bottom: 0 } });

    // Hover: no máximo 1 escrita por quadro, e o store ignora a mesma barra. Como o Home Broker, o candle marcado FICA
    // no cabeçalho quando o mouse sai do gráfico (só troca ao passar por outro candle, ou de mercado/tempo).
    let frame = 0;
    let pending: BarDto | null = null;
    const onMove = (param: MouseEventParams) => {
      const bar = param.time === undefined ? undefined : byTimeRef.current.get(param.time as UTCTimestamp);
      if (!bar) return;
      pending = bar;
      if (!frame)
        frame = requestAnimationFrame(() => {
          frame = 0;
          hoverRef.current.set(pending);
        });
    };
    created.subscribeCrosshairMove(onMove);
    setChart(created);
    setVolume(histogram);
    return () => {
      cancelAnimationFrame(frame);
      created.unsubscribeCrosshairMove(onMove);
      hoverRef.current.set(null);
      setPriceSeries(null);
      setVolume(null);
      setChart(null);
      fittedFor.current = null;
      // Depois das limpezas dos outros efeitos (o React as roda em seguida, nesta mesma ordem de declaração): elas soltam
      // séries e primitivas e com isso agendam um quadro de desenho. Removido antes, esse quadro rodava sobre canvases já
      // descartados ⇒ “Object is disposed” sem tratamento na troca BBDC3 ↔ BBDC3F (auditoria de 11/11/2026). Removido
      // depois, o `remove()` cancela o quadro pendente.
      queueMicrotask(() => created.remove());
    };
  }, []);

  useEffect(() => {
    chart?.applyOptions(chartColors(palette));
  }, [chart, palette]);

  // Trocar o tipo troca só a série de preço.
  useEffect(() => {
    if (!chart) return;
    const created = addPriceSeries(chart, kind, paletteRef.current);
    created.applyOptions({ priceFormat: { type: "price", precision: 2, minMove: 0.01 }, priceLineStyle: LineStyle.LargeDashed, priceLineWidth: 1, lastValueVisible: false });
    created.priceScale().applyOptions({ scaleMargins: { top: 0.1, bottom: 0.18 } });
    setPriceSeries({ api: created, kind });
    return () => {
      setPriceSeries(null);
      // Desmontagem: o efeito do gráfico já pode ter removido tudo.
      whenAlive(() => chart.removeSeries(created));
    };
  }, [chart, kind]);

  useEffect(() => {
    if (series && seriesKind) series.applyOptions(seriesColors(seriesKind, palette));
  }, [series, seriesKind, palette]);

  useEffect(() => {
    if (!series || !seriesKind || !chart) return;
    const ohlc = isOhlc(seriesKind);
    // Doji (abertura = fechamento) desenhado neutro, como na corretora; os demais usam o verde/vermelho da série.
    const neutral = palette.ink2;
    const dojiColors = seriesKind === "candle" ? { color: neutral, wickColor: neutral, borderColor: neutral } : { color: neutral };
    const point = (b: BarDto) =>
      ohlc
        ? { time: toChartTime(b.start), open: toPlot(b.open), high: toPlot(b.high), low: toPlot(b.low), close: toPlot(b.close), ...(isDoji(b) ? dojiColors : {}) }
        : { time: toChartTime(b.start), value: toPlot(b.close) };
    const sameDrawing = drawn.current?.series === series && drawn.current.palette === palette;
    const tail = tailFrom(sameDrawing ? drawn.current!.bars : null, bars);
    // A cada 2 s no pregão só o candle corrente muda (ou nasce um): `update` redesenha a ponta, não ~2.000 pontos.
    if (tail === null) series.setData(bars.map(point));
    else for (const b of bars.slice(tail)) series.update(point(b));
    drawn.current = { series, bars, palette };
    // Só ao abrir ou trocar o tempo: o incremento de 2 s não tira o usuário de onde ele arrastou.
    if (fittedFor.current === viewKey) return;
    fittedFor.current = viewKey;
    // Como o Home Broker: abre nos ~180 candles mais recentes; arrastar para a esquerda mostra o resto.
    const visible = 180;
    if (bars.length > visible) chart.timeScale().setVisibleLogicalRange({ from: bars.length - visible, to: bars.length + 6 });
    else chart.timeScale().fitContent();
  }, [chart, series, seriesKind, bars, viewKey, palette]);

  const volumeDrawn = useRef<{ volume: ISeriesApi<"Histogram">; bars: readonly BarDto[]; palette: Palette } | null>(null);
  useEffect(() => {
    if (!volume) return;
    const point = (b: BarDto) => ({ time: toChartTime(b.start), value: toPlot(b.volume), color: `${trendColor(bodyTrend(b), palette)}59` });
    const previous = volumeDrawn.current;
    const tail = previous?.volume === volume && previous.palette === palette ? tailFrom(previous.bars, bars) : null;
    if (tail === null) volume.setData(bars.map(point));
    else for (const b of bars.slice(tail)) volume.update(point(b));
    volumeDrawn.current = { volume, bars, palette };
  }, [volume, bars, palette]);

  // Por valor: cada incremento de 2 s traz um objeto novo, e recriar a linha à toa piscaria o chip.
  const reference = position?.reference ?? null;
  // Etiqueta do último preço como o Home Broker (ticket 43, decisão do investidor em 11/11/2026): caixa verde-escura
  // fixa e seta + linha tracejada na direção do último negócio (tick zero). Não segue o candle do mouse. Linha/área: cor da série.
  const lastBar = bars.at(-1);
  // Por valor (string): o incremento de 2 s traz objetos novos, mas a cor só muda quando a direção muda.
  const lastTrend = bars.length > 0 ? trendAt(bars, bars.length - 1) : "flat";
  useEffect(() => {
    if (!series || !seriesKind || !lastBar) return;
    const tag = new AxisTag();
    series.attachPrimitive(tag);
    const trend = isOhlc(seriesKind) ? lastTrend : null;
    if (trend) {
      const { box, text, arrow } = lastPriceTagColors(trend, palette);
      series.applyOptions({ priceLineColor: arrow }); // linha tracejada na cor da seta, como a XP
      tag.set({ price: toPlot(lastBar.close), text: axisText(lastBar.close), color: box, textColor: text, tipColor: arrow, font: tagFont() });
    } else {
      series.applyOptions({ priceLineColor: palette.link }); // linha/área: a etiqueta acompanha a cor da série
      tag.set({ price: toPlot(lastBar.close), text: axisText(lastBar.close), color: palette.link, textColor: palette.onPrimary, font: tagFont() });
    }
    return () => {
      whenAlive(() => series.detachPrimitive(tag));
    };
  }, [series, seriesKind, lastBar, lastTrend, palette]);

  // Cursor: etiqueta cinza com ponta no preço sob o mouse (no máximo 1 desenho por quadro, a biblioteca agrupa).
  useEffect(() => {
    if (!chart || !series) return;
    const tag = new AxisTag("top");
    series.attachPrimitive(tag);
        const onMove = (param: MouseEventParams) => {
      const price = param.point ? series.coordinateToPrice(param.point.y) : null;
      tag.set(price === null ? null : { price, text: priceText.format(price), color: palette.ruleStrong, textColor: palette.ink, font: tagFont() });
    };
    chart.subscribeCrosshairMove(onMove);
    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      whenAlive(() => series.detachPrimitive(tag));
    };
  }, [chart, series, palette]);

  useEffect(() => {
    if (!series) return;
    const cost = averageCost && showCost ? toPlot(averageCost) : null;
    // A base do dia (fechamento anterior) sempre cabe na escala, como a linha da posição no Home Broker;
    // o custo médio entra junto com a própria linha (botão ligado).
    const pricesKeptInView = [reference !== null ? toPlot(reference) : null, cost].filter((v): v is number => v !== null);
    series.applyOptions({
      autoscaleInfoProvider: (original: () => AutoscaleInfo | null) => {
        const range = original();
        if (!range?.priceRange || pricesKeptInView.length === 0) return range;
        return { ...range, priceRange: { minValue: Math.min(range.priceRange.minValue, ...pricesKeptInView), maxValue: Math.max(range.priceRange.maxValue, ...pricesKeptInView) } };
      },
    });
    if (cost === null) return;
    const line: IPriceLine = series.createPriceLine({ price: cost, color: palette.link, lineWidth: 1, lineStyle: LineStyle.LargeDashed, axisLabelVisible: true, title: "Custo médio" });
    priceLinesRef.current = ["Custo médio"];
    return () => {
      priceLinesRef.current = [];
      series.removePriceLine(line);
    };
  }, [series, averageCost, showCost, reference, palette]);

  useEffect(() => {
    if (!series || !chart || reference === null) return;
    const price = toPlot(reference);
    // Como o Home Broker: a linha da posição comprada é sempre verde; o sinal do resultado vai no chip.
    const line = series.createPriceLine({
      price,
      color: palette.up,
      lineWidth: 1,
      lineStyle: LineStyle.LargeDashed,
      axisLabelVisible: false, // etiqueta própria abaixo (a da biblioteca não aceita fundo translúcido)
      title: "",
    });
    let lastY: number | null = Number.NaN;
    const anchor = new PriceAnchor(series, price, (y) => {
      const element = chip.current;
      const height = container.current?.clientHeight ?? 0;
      const shown = y !== null && y >= 10 && y <= height - 40 ? Math.round(y) : null;
      if (!element || shown === lastY) return;
      lastY = shown;
      element.style.visibility = shown === null ? "hidden" : "visible";
      if (shown !== null) element.style.transform = `translateY(${shown}px) translateY(-50%)`;
    });
    const pane = chart.panes()[0]!;
    pane.attachPrimitive(anchor);
    // Etiqueta no eixo igual ao chip da carteira: verde escuro (15% do verde sobre o painel), letras verdes e ponta.
    const label = new AxisTag();
    series.attachPrimitive(label);
    label.set({ price, text: axisText(reference), color: mixHex(palette.gain, palette.sheet, POSITION_TINT), textColor: palette.gain, font: tagFont() });
    return () =>
      whenAlive(() => {
        series.detachPrimitive(label);
        pane.detachPrimitive(anchor);
        series.removePriceLine(line);
      });
  }, [chart, series, reference, palette]);

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full" />
      {position && (
        // Só leitura: o “×” de zerar do Home Broker é uma ordem e fica de fora (o app nunca negocia).
        <div
          ref={chip}
          data-testid="position-line"
          aria-hidden
          style={{ visibility: "hidden" }}
          className="pointer-events-none absolute top-0 left-2 z-10 flex items-center gap-1 text-detail font-semibold tabular-nums"
        >
          <span className="inline-flex items-center gap-1 rounded-md border border-gain/40 bg-[color-mix(in_srgb,var(--gain)_15%,var(--sheet))] px-1.5 py-0.5 text-gain">
            <Wallet aria-hidden size={12} strokeWidth={2.25} />
            {position.quantity} C{positionSession && ` · ${positionSession}`}
          </span>
          <span className="rounded-full bg-ink px-2 py-0.5 text-sheet">{formatBrl(position.dayResult)}</span>
        </div>
      )}
    </div>
  );
}
