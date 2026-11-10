import type { BarDto } from "@bbdc/contracts";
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
  type IChartApi,
  type ISeriesApi,
  type MouseEventParams,
  type SeriesType,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";

export type ChartKind = "candle" | "line" | "area" | "bar";

export interface PriceChartProps {
  bars: readonly BarDto[];
  kind: ChartKind;
  /** Custo médio (string decimal) para a linha tracejada; `null` = sem linha. */
  averageCost: string | null;
  /** Inclui o custo médio na escala (pode achatar candles muito próximos entre si). */
  keepCostInView: boolean;
  /** Barra sob o cursor/toque; `null` = saiu do gráfico (volta para a última). */
  onHover: (bar: BarDto | null) => void;
}

/** O gráfico desenha em UTC: deslocar −3 h faz o eixo mostrar o relógio de São Paulo (UTC−3 fixo, como o calendário B3). */
const SAO_PAULO_OFFSET_S = -3 * 3_600;
const toChartTime = (iso: string) => (Date.parse(iso) / 1000 + SAO_PAULO_OFFSET_S) as UTCTimestamp;
/**
 * Exceção à regra “nunca Number() com dinheiro” (DR-01): o canvas só aceita `number` para desenhar.
 * Nenhum cálculo de valor sai daqui; os números exibidos em texto vêm das strings da API.
 */
const toPlot = (decimal: string) => Number.parseFloat(decimal);
const priceText = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

interface Palette {
  sheet: string;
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
  return { sheet: v("--sheet"), ink2: v("--ink-2"), ink3: v("--ink-3"), rule: v("--rule"), up: v("--chart-up"), down: v("--chart-down"), link: v("--link") };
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

function addPriceSeries(chart: IChartApi, kind: ChartKind, p: Palette): ISeriesApi<SeriesType> {
  switch (kind) {
    case "candle":
      // Como o Home Broker: corpos cheios verde/vermelho. A cor não está sozinha: OHLCV, legenda e tabela dizem o mesmo.
      return chart.addSeries(CandlestickSeries, { upColor: p.up, downColor: p.down, borderVisible: false, wickUpColor: p.up, wickDownColor: p.down });
    case "bar":
      return chart.addSeries(BarSeries, { upColor: p.up, downColor: p.down, thinBars: false });
    case "line":
      return chart.addSeries(LineSeries, { color: p.link, lineWidth: 2 });
    case "area":
      return chart.addSeries(AreaSeries, { lineColor: p.link, topColor: `${p.link}55`, bottomColor: `${p.link}05`, lineWidth: 2 });
  }
}

export default function PriceChart({ bars, kind, averageCost, keepCostInView, onHover }: PriceChartProps) {
  const container = useRef<HTMLDivElement>(null);
  const palette = usePalette();
  const hover = useRef(onHover);
  hover.current = onHover;

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const chart = createChart(element, {
      autoSize: true,
      layout: {
        background: { type: ColorType.Solid, color: palette.sheet },
        textColor: palette.ink3,
        fontFamily: getComputedStyle(document.body).fontFamily,
        attributionLogo: false, // atribuição da licença em texto, fora do gráfico (ver AssetPage)
      },
      grid: { vertLines: { visible: false }, horzLines: { color: `${palette.rule}99` } },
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
          const two = (n: number) => String(n).padStart(2, "0");
          if (type === TickMarkType.DayOfMonth) return `${two(d.getUTCDate())}/${two(d.getUTCMonth() + 1)}`;
          if (type === TickMarkType.Month) return `${two(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
          if (type === TickMarkType.Year) return String(d.getUTCFullYear());
          return `${two(d.getUTCHours())}:${two(d.getUTCMinutes())}`;
        },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: palette.ink3, style: LineStyle.Solid, width: 1, labelBackgroundColor: palette.ink3 },
        horzLine: { color: palette.ink3, style: LineStyle.Dashed, labelBackgroundColor: palette.ink3 },
      },
      localization: { locale: "pt-BR", priceFormatter: (value: number) => priceText.format(value) },
    });

    const series = addPriceSeries(chart, kind, palette);
    const cost = averageCost ? toPlot(averageCost) : null;
    series.applyOptions({
      priceFormat: { type: "price", precision: 2, minMove: 0.01 },
      autoscaleInfoProvider: (original: () => { priceRange: { minValue: number; maxValue: number } } | null) => {
        const range = original();
        if (!range || cost === null || !keepCostInView) return range;
        return { ...range, priceRange: { minValue: Math.min(range.priceRange.minValue, cost), maxValue: Math.max(range.priceRange.maxValue, cost) } };
      },
    });
    series.applyOptions({ priceLineStyle: LineStyle.Dashed, priceLineWidth: 1 });
    series.priceScale().applyOptions({ scaleMargins: { top: 0.1, bottom: 0.16 } });
    const ohlc = kind === "candle" || kind === "bar";
    series.setData(
      bars.map((b) =>
        ohlc
          ? { time: toChartTime(b.start), open: toPlot(b.open), high: toPlot(b.high), low: toPlot(b.low), close: toPlot(b.close) }
          : { time: toChartTime(b.start), value: toPlot(b.close) },
      ),
    );

    const volume = chart.addSeries(HistogramSeries, { priceFormat: { type: "volume" }, priceScaleId: "volume", lastValueVisible: false, priceLineVisible: false });
    // Volume discreto na faixa de baixo, sem disputar com o preço.
    volume.priceScale().applyOptions({ scaleMargins: { top: 0.88, bottom: 0 } });
    volume.setData(
      bars.map((b) => ({ time: toChartTime(b.start), value: toPlot(b.volume), color: `${toPlot(b.close) >= toPlot(b.open) ? palette.up : palette.down}40` })),
    );

    if (cost !== null) {
      series.createPriceLine({ price: cost, color: palette.link, lineWidth: 1, lineStyle: LineStyle.LargeDashed, axisLabelVisible: true, title: "Custo médio" });
    }

    const byTime = new Map(bars.map((b) => [toChartTime(b.start), b]));
    const onMove = (param: MouseEventParams) => {
      hover.current(param.time === undefined ? null : (byTime.get(param.time as UTCTimestamp) ?? null));
    };
    chart.subscribeCrosshairMove(onMove);
    // Como o Home Broker: abre nos ~180 candles mais recentes; arrastar para a esquerda mostra o resto.
    const visible = 180;
    if (bars.length > visible) chart.timeScale().setVisibleLogicalRange({ from: bars.length - visible, to: bars.length + 6 });
    else chart.timeScale().fitContent();
    return () => {
      chart.unsubscribeCrosshairMove(onMove);
      chart.remove();
    };
  }, [bars, kind, averageCost, keepCostInView, palette]);

  return <div ref={container} className="h-full w-full" />;
}
