import type { IChartApi, LogicalRange, Logical, MouseEventParams } from "lightweight-charts";
import { toChartTime } from "./chart-time.js";

/**
 * Sonda do gráfico (missão de estabilização, 12/11/2026): mede a janela visível pela API oficial do Lightweight Charts
 * 5.2 (escala lógica, `timeToCoordinate`, `coordinateToTime`), para os testes não dependerem de varrer pixels nem do
 * cabeçalho (que “gruda” no último candle quando o cursor está no vazio). Só números e horários de candles já
 * desenhados — nunca o objeto do gráfico nem dados da carteira. Instalada só em dev e no build `--mode e2e`.
 */
export interface VisibleWindow {
  /** Índice do 1º/último candle com dados na tela (−1 se nenhum). */
  firstIndex: number;
  lastIndex: number;
  /** Índice do último candle da série (−1 sem candles). */
  lastBarIndex: number;
  visibleBars: number;
  /** Posições lógicas vazias à direita do último candle que estão na tela. */
  emptySlotsRight: number;
  /** Início (ISO, UTC) do 1º/último candle visível. */
  firstBarStart: string | null;
  lastBarStart: string | null;
}

/** Pura: o intervalo lógico visível (`getVisibleLogicalRange`) aplicado aos inícios dos candles da série. */
export function visibleWindow(range: { from: number; to: number } | null, barStarts: readonly string[]): VisibleWindow {
  const lastBarIndex = barStarts.length - 1;
  if (!range || lastBarIndex < 0) return { firstIndex: -1, lastIndex: -1, lastBarIndex, visibleBars: 0, emptySlotsRight: 0, firstBarStart: null, lastBarStart: null };
  const firstIndex = Math.max(0, Math.ceil(range.from));
  const lastIndex = Math.min(lastBarIndex, Math.floor(range.to));
  const visibleBars = Math.max(0, lastIndex - firstIndex + 1);
  return {
    firstIndex: visibleBars ? firstIndex : -1,
    lastIndex: visibleBars ? lastIndex : -1,
    lastBarIndex,
    visibleBars,
    emptySlotsRight: Math.max(0, Math.floor(range.to) - lastBarIndex),
    firstBarStart: visibleBars ? barStarts[firstIndex]! : null,
    lastBarStart: visibleBars ? barStarts[lastIndex]! : null,
  };
}

export interface ChartProbeSnapshot extends VisibleWindow {
  logicalFrom: number | null;
  logicalTo: number | null;
  barSpacing: number;
  rightOffset: number;
  /** Largura útil do painel de candles (sem a escala de preço), em px CSS. */
  paneWidth: number;
}

export interface ChartProbe {
  snapshot(): ChartProbeSnapshot;
  /** x (px CSS, relativo ao painel) do centro da posição lógica `index` — vale também no vazio à direita. */
  xOfIndex(index: number): number | null;
  /** x do candle que começa em `iso` (null se não estiver na série). */
  xOfStart(iso: string): number | null;
  /** O que a escala de tempo diz que existe em `x`: início ISO do candle, ou null (vazio — nenhum horário inventado). */
  startAtX(x: number): string | null;
  /** Eventos de cursor que o Lightweight Charts entregou a este gráfico e o início do último candle informado. */
  crosshair(): { events: number; withCandle: number; lastStart: string | null; lastPoint: { x: number; y: number } | null };
  /** Títulos das linhas de preço que o app desenhou (ex.: "Custo médio"). */
  priceLines(): string[];
  /** Faixa de preço visível na escala da direita. */
  priceRange(): { from: number; to: number } | null;
  /** Solta a assinatura de cursor (chamado na desmontagem). */
  dispose(): void;
}

declare global {
  interface Window {
    __bbdcChartProbe?: ChartProbe;
  }
}

export const chartProbeEnabled = import.meta.env.DEV || import.meta.env.MODE === "e2e";

export function createChartProbe(chart: IChartApi, barStarts: () => readonly string[], priceLines: () => readonly string[] = () => []): ChartProbe {
  const scale = () => chart.timeScale();
  const isoOfChartTime = (time: number) => barStarts().find((iso) => toChartTime(iso) === time) ?? null;
  const moves = { events: 0, withCandle: 0, lastStart: null as string | null, lastPoint: null as { x: number; y: number } | null };
  const onMove = (param: MouseEventParams) => {
    moves.events += 1;
    moves.lastPoint = param.point ? { x: param.point.x, y: param.point.y } : null;
    if (typeof param.time !== "number") return;
    moves.withCandle += 1;
    moves.lastStart = isoOfChartTime(param.time);
  };
  chart.subscribeCrosshairMove(onMove);
  return {
    crosshair: () => ({ ...moves }),
    priceLines: () => [...priceLines()],
    priceRange: () => {
      const range = chart.priceScale("right").getVisibleRange();
      return range ? { from: range.from, to: range.to } : null;
    },
    dispose: () => chart.unsubscribeCrosshairMove(onMove),
    snapshot() {
      const range: LogicalRange | null = scale().getVisibleLogicalRange();
      const options = scale().options();
      return {
        ...visibleWindow(range ? { from: range.from, to: range.to } : null, barStarts()),
        logicalFrom: range?.from ?? null,
        logicalTo: range?.to ?? null,
        barSpacing: options.barSpacing,
        rightOffset: options.rightOffset,
        paneWidth: scale().width(),
      };
    },
    xOfIndex: (index) => scale().logicalToCoordinate(index as Logical),
    xOfStart: (iso) => scale().timeToCoordinate(toChartTime(iso)),
    startAtX(x) {
      const time = scale().coordinateToTime(x);
      return typeof time === "number" ? isoOfChartTime(time) : null;
    },
  };
}
