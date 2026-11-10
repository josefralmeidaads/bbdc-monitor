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
  TickMarkType,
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
  /** Inclui o custo médio na escala (pode achatar candles muito próximos entre si). */
  keepCostInView: boolean;
  /** Linha da posição do dia (fechamento anterior) com o chip “40 C · resultado”, como no Home Broker. */
  position: Position | null;
  /** Barra sob o cursor/toque; `null` = saiu do gráfico (volta para a última). */
  hover: HoverStore;
}

/** O gráfico desenha em UTC: deslocar −3 h faz o eixo mostrar o relógio de São Paulo (UTC−3 fixo, como o calendário B3). */
const SAO_PAULO_OFFSET_S = -3 * 3_600;
const toChartTime = (iso: string) => (Date.parse(iso) / 1000 + SAO_PAULO_OFFSET_S) as UTCTimestamp;
/**
 * Exceção à regra “nunca Number() com dinheiro” (DR-01): o canvas só aceita `number` para desenhar.
 * Nenhum cálculo de valor sai daqui; os números exibidos em texto vêm das strings da API.
 */
const toPlot = (decimal: string) => Number.parseFloat(decimal);
/** Eixo e etiquetas com 4 casas, como o Home Broker (13,5894 no cursor). */
const priceText = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const two = (n: number) => String(n).padStart(2, "0");
/** Etiqueta do cursor no eixo do tempo: “09/11 17:40”; no diário, “09/11/2026”. */
function crosshairTime(time: Time): string {
  const d = new Date((time as number) * 1000);
  const day = `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}`;
  return d.getUTCHours() === 0 && d.getUTCMinutes() === 0 ? `${day}/${d.getUTCFullYear()}` : `${day} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
}

interface Palette {
  sheet: string;
  ground: string;
  ink: string;
  onPrimary: string;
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
  const v = (name: string) => css.getPropertyValue(name).trim();
  return { sheet: v("--sheet"), ground: v("--ground"), ink: v("--ink"), onPrimary: v("--on-primary"), ink2: v("--ink-2"), ink3: v("--ink-3"), rule: v("--rule"), up: v("--chart-up"), down: v("--chart-down"), link: v("--link") };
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

/** Tema escuro? (luminância do fundo do painel) — as etiquetas do eixo ficam escuras nos dois temas, como na XP. */
function isDark(hex: string): boolean {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i.exec(hex);
  if (!m) return true;
  const [r, g, b] = [m[1], m[2], m[3]].map((x) => Number.parseInt(x!, 16));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b! < 128;
}
/** Fundo das etiquetas do cursor e da linha da posição: quase preto no escuro, tinta escura no claro. */
const tagDark = (p: Palette) => (isDark(p.sheet) ? p.ground : p.ink);

function chartColors(p: Palette) {
  return {
    layout: { background: { type: ColorType.Solid, color: p.sheet }, textColor: p.ink3 },
    grid: { vertLines: { visible: false }, horzLines: { color: `${p.rule}99` } },
    crosshair: {
      // Como o Home Broker: linhas sólidas claras e etiquetas no eixo.
      vertLine: { color: p.ink3, style: LineStyle.Solid, width: 1 as const, labelBackgroundColor: tagDark(p) },
      horzLine: { color: p.ink2, style: LineStyle.Solid, width: 1 as const, labelBackgroundColor: tagDark(p) },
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
 * Etiqueta do último preço com ponta, como no Home Broker: desenhada no eixo de preço (a biblioteca só faz retângulo).
 * A cor segue o último candle (verde subiu, vermelho caiu); a posição é calculada na hora de pintar.
 */
class LastPriceTag implements ISeriesPrimitive<Time> {
  private series: ISeriesApi<SeriesType> | null = null;
  private requestUpdate: (() => void) | null = null;
  private value: { price: number; text: string; color: string; textColor: string; font: string } | null = null;
  private readonly view: IPrimitivePaneView = {
    zOrder: () => "top",
    renderer: () => ({
      draw: (target) => {
        const v = this.value;
        const y = v && this.series?.priceToCoordinate(v.price);
        if (!v || y === null || y === undefined) return;
        target.useMediaCoordinateSpace(({ context: ctx, mediaSize }) => {
          const h = 18;
          const tip = 6;
          const top = Math.round(y - h / 2);
          const right = mediaSize.width - 1;
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(tip, top);
          ctx.lineTo(right - 3, top);
          ctx.arcTo(right, top, right, top + 3, 3);
          ctx.lineTo(right, top + h - 3);
          ctx.arcTo(right, top + h, right - 3, top + h, 3);
          ctx.lineTo(tip, top + h);
          ctx.closePath();
          ctx.fillStyle = v.color;
          ctx.fill();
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
  set(value: LastPriceTag["value"]) {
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

export default function PriceChart({ bars, kind, viewKey, averageCost, keepCostInView, position, hover }: PriceChartProps) {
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
        // Separador de dia como no Home Broker ("10/11"); o horário já vem deslocado para São Paulo.
        tickMarkFormatter: (time: number, type: TickMarkType) => {
          const d = new Date(time * 1000);
          if (type === TickMarkType.DayOfMonth) return `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}`;
          if (type === TickMarkType.Month) return `${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
          if (type === TickMarkType.Year) return String(d.getUTCFullYear());
          return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
        },
      },
      crosshair: { ...chartColors(paletteRef.current).crosshair, mode: CrosshairMode.Normal },
      localization: { locale: "pt-BR", priceFormatter: (value: number) => priceText.format(value), timeFormatter: crosshairTime },
    });
    const histogram = created.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "volume", lastValueVisible: false, priceLineVisible: false });
    // Volume na faixa de baixo (14% da altura), visível sem disputar com o preço.
    histogram.priceScale().applyOptions({ scaleMargins: { top: 0.86, bottom: 0 } });

    // Hover: no máximo 1 escrita por quadro, e o store ignora a mesma barra.
    let frame = 0;
    let pending: BarDto | null = null;
    const onMove = (param: MouseEventParams) => {
      pending = param.time === undefined ? null : (byTimeRef.current.get(param.time as UTCTimestamp) ?? null);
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
      created.remove();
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
      try {
        chart.removeSeries(created);
      } catch {
        /* gráfico já removido */
      }
    };
  }, [chart, kind]);

  useEffect(() => {
    if (series && seriesKind) series.applyOptions(seriesColors(seriesKind, palette));
  }, [series, seriesKind, palette]);

  useEffect(() => {
    if (!series || !seriesKind || !chart) return;
    const ohlc = seriesKind === "candle" || seriesKind === "bar";
    series.setData(
      bars.map((b) =>
        ohlc
          ? { time: toChartTime(b.start), open: toPlot(b.open), high: toPlot(b.high), low: toPlot(b.low), close: toPlot(b.close) }
          : { time: toChartTime(b.start), value: toPlot(b.close) },
      ),
    );
    // Só ao abrir ou trocar o tempo: a atualização de 30 s não tira o usuário de onde ele arrastou.
    if (fittedFor.current === viewKey) return;
    fittedFor.current = viewKey;
    // Como o Home Broker: abre nos ~180 candles mais recentes; arrastar para a esquerda mostra o resto.
    const visible = 180;
    if (bars.length > visible) chart.timeScale().setVisibleLogicalRange({ from: bars.length - visible, to: bars.length + 6 });
    else chart.timeScale().fitContent();
  }, [chart, series, seriesKind, bars, viewKey]);

  useEffect(() => {
    volume?.setData(
      bars.map((b) => ({ time: toChartTime(b.start), value: toPlot(b.volume), color: `${toPlot(b.close) >= toPlot(b.open) ? palette.up : palette.down}59` })),
    );
  }, [volume, bars, palette]);

  // Por valor: cada incremento de 2 s traz um objeto novo, e recriar a linha à toa piscaria o chip.
  const reference = position?.reference ?? null;
  // Etiqueta com ponta do último preço: cor do último candle (na linha/área, a cor da série).
  const lastBar = bars.at(-1);
  useEffect(() => {
    if (!series || !seriesKind || !lastBar) return;
    const tag = new LastPriceTag();
    series.attachPrimitive(tag);
    const ohlc = seriesKind === "candle" || seriesKind === "bar";
    const color = !ohlc ? palette.link : toPlot(lastBar.close) >= toPlot(lastBar.open) ? palette.up : palette.down;
    series.applyOptions({ priceLineColor: color }); // linha tracejada e etiqueta com a mesma cor, como a XP
    tag.set({ price: toPlot(lastBar.close), text: priceText.format(toPlot(lastBar.close)), color, textColor: palette.onPrimary, font: `600 12px ${getComputedStyle(document.body).fontFamily}` });
    return () => {
      try {
        series.detachPrimitive(tag);
      } catch {
        /* gráfico já removido */
      }
    };
  }, [series, seriesKind, lastBar, palette]);

  useEffect(() => {
    if (!series) return;
    const cost = averageCost ? toPlot(averageCost) : null;
    // A base do dia (fechamento anterior) sempre cabe na escala, como a linha da posição no Home Broker;
    // o custo médio só entra com o botão (costuma estar longe e achataria os candles).
    const keep = [reference !== null ? toPlot(reference) : null, keepCostInView ? cost : null].filter((v): v is number => v !== null);
    series.applyOptions({
      autoscaleInfoProvider: (original: () => AutoscaleInfo | null) => {
        const range = original();
        if (!range?.priceRange || keep.length === 0) return range;
        return { ...range, priceRange: { minValue: Math.min(range.priceRange.minValue, ...keep), maxValue: Math.max(range.priceRange.maxValue, ...keep) } };
      },
    });
    if (cost === null) return;
    const line: IPriceLine = series.createPriceLine({ price: cost, color: palette.link, lineWidth: 1, lineStyle: LineStyle.LargeDashed, axisLabelVisible: true, title: "Custo médio" });
    return () => series.removePriceLine(line);
  }, [series, averageCost, keepCostInView, reference, palette]);

  useEffect(() => {
    if (!series || !chart || reference === null) return;
    const price = toPlot(reference);
    // Como o Home Broker: a linha da posição comprada é sempre verde; o sinal do resultado vai no chip.
    const line = series.createPriceLine({
      price,
      color: palette.up,
      lineWidth: 1,
      lineStyle: LineStyle.LargeDashed,
      axisLabelVisible: true,
      axisLabelColor: tagDark(palette),
      axisLabelTextColor: isDark(palette.sheet) ? palette.ink : palette.sheet,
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
    return () => {
      try {
        pane.detachPrimitive(anchor);
        series.removePriceLine(line);
      } catch {
        /* gráfico já removido */
      }
    };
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
          <span className="inline-flex items-center gap-1 rounded-md border border-gain bg-sheet px-1.5 py-0.5 text-gain">
            <Wallet aria-hidden size={12} strokeWidth={2.25} />
            {position.quantity} C
          </span>
          <span className="rounded-full bg-ink px-2 py-0.5 text-sheet">{formatBrl(position.dayResult)}</span>
        </div>
      )}
    </div>
  );
}
