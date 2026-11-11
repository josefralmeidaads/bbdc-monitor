import { Decimal, toFixed2, type DecimalString } from "./decimal.js";
import { SAO_PAULO_OFFSET_MS } from "./symbols.js";

/** Barra OHLCV (ADR-0011). Preços em string decimal; volume = ações negociadas (inteiro em string). */
export interface PriceBar {
  /** Início da barra (instante real, UTC). */
  start: Date;
  open: DecimalString;
  high: DecimalString;
  low: DecimalString;
  close: DecimalString;
  volume: DecimalString;
}

export type BarTimeframe = "1m" | "5m" | "15m" | "1h" | "1D";

const BUCKET_MS: Record<Exclude<BarTimeframe, "1m">, number> = {
  "5m": 5 * 60_000,
  "15m": 15 * 60_000,
  "1h": 60 * 60_000,
  "1D": 24 * 60 * 60_000,
};

/** Início do balde no relógio de São Paulo (10:00, 10:05…; diário à 00:00 de SP). */
function bucketStart(start: Date, size: number): number {
  const local = start.getTime() + SAO_PAULO_OFFSET_MS;
  return local - (local % size) - SAO_PAULO_OFFSET_MS;
}

/** Início do candle de `timeframe` que contém `at` (1 min = minuto cheio). Base do pedido incremental `since`. */
export function barBucketStart(at: Date, timeframe: BarTimeframe): Date {
  return new Date(timeframe === "1m" ? at.getTime() - (at.getTime() % 60_000) : bucketStart(at, BUCKET_MS[timeframe]));
}

/**
 * Agrega barras M1 em `timeframe`: abertura = 1ª, máxima = maior, mínima = menor, fechamento = última,
 * volume somado. Nunca cria barra onde não houve negócio (sem interpolação).
 */
export function aggregateBars(bars: readonly PriceBar[], timeframe: BarTimeframe): PriceBar[] {
  const sorted = [...bars].sort((a, b) => a.start.getTime() - b.start.getTime());
  if (timeframe === "1m") return sorted;
  const size = BUCKET_MS[timeframe];
  const out: Array<{ start: number; open: Decimal; high: Decimal; low: Decimal; close: Decimal; volume: Decimal }> = [];
  for (const bar of sorted) {
    const start = bucketStart(bar.start, size);
    const current = out.at(-1);
    if (current?.start === start) {
      current.high = Decimal.max(current.high, bar.high);
      current.low = Decimal.min(current.low, bar.low);
      current.close = new Decimal(bar.close);
      current.volume = current.volume.plus(bar.volume);
    } else {
      out.push({ start, open: new Decimal(bar.open), high: new Decimal(bar.high), low: new Decimal(bar.low), close: new Decimal(bar.close), volume: new Decimal(bar.volume) });
    }
  }
  return out.map((b) => ({
    start: new Date(b.start),
    open: toFixed2(b.open),
    high: toFixed2(b.high),
    low: toFixed2(b.low),
    close: toFixed2(b.close),
    volume: b.volume.toFixed(0),
  }));
}

/**
 * Volume financeiro ESTIMADO (R$, 2 casas): Σ ações do minuto × fechamento do minuto. As barras M1 não trazem o preço
 * de cada negócio, então não é o número oficial da B3; a tela mostra com “≈”. Em 10/11/2026: ≈ 89,52 mi contra
 * 89,51M da corretora. Sem barras ⇒ "0.00".
 */
export function estimateTurnover(bars: readonly PriceBar[]): DecimalString {
  return toFixed2(bars.reduce((sum, bar) => sum.plus(new Decimal(bar.volume).times(bar.close)), new Decimal(0)));
}
