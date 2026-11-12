import { Decimal, type DecimalString } from "./decimal.js";
import type { PriceBar } from "./price-bars.js";
import { SAO_PAULO_OFFSET_MS } from "./symbols.js";

// Comparador da auditoria temporal (11/11/2026): decide se duas fontes falam do MESMO intervalo pelo conteúdo (OHLC),
// nunca pelo texto do horário. Testa deslocamentos de −2 a +2 min; volume é conferido à parte (fontes podem chamar de
// “Vol” coisas diferentes — no BBDC3 a XP mostra o total de negócios do dia) e nunca decide o alinhamento.

/** Um candle visto em outra tela (ex.: cabeçalho da XP com o cursor parado nele), rotulado “HH:MM” de São Paulo. */
export interface CandleObservation {
  label: string;
  open: DecimalString;
  high: DecimalString;
  low: DecimalString;
  close: DecimalString;
  volume?: DecimalString | null;
}

export type AlignmentVerdict = "MESMO_INTERVALO" | "DESLOCADO" | "AMBIGUO" | "SEM_CORRESPONDENCIA" | "SEM_DADOS";

export interface CandleAlignment {
  verdict: AlignmentVerdict;
  /** Rótulo observado + `shiftMinutes` = início do candle de referência; `null` sem conclusão única. */
  shiftMinutes: number | null;
  byShift: Array<{ shiftMinutes: number; compared: number; matched: number }>;
  /** Rótulos em que o volume difere da referência (só com alinhamento único). */
  volumeMismatches: string[];
}

const MAX_SHIFT_MINUTES = 2;
const minuteOfDay = (label: string) => Number(label.slice(0, 2)) * 60 + Number(label.slice(3, 5));
const spMinuteOfDay = (start: Date) => Math.floor(((start.getTime() + SAO_PAULO_OFFSET_MS) % 86_400_000) / 60_000);
const sameOhlc = (a: CandleObservation, b: PriceBar) =>
  new Decimal(a.open).eq(b.open) && new Decimal(a.high).eq(b.high) && new Decimal(a.low).eq(b.low) && new Decimal(a.close).eq(b.close);

/** Candles M1 de referência (ex.: MT5) × observações de outra fonte, no mesmo pregão. */
export function alignCandles(reference: readonly PriceBar[], observations: readonly CandleObservation[]): CandleAlignment {
  if (observations.length === 0) return { verdict: "SEM_DADOS", shiftMinutes: null, byShift: [], volumeMismatches: [] };
  const byMinute = new Map(reference.map((bar) => [spMinuteOfDay(bar.start), bar]));

  const byShift = [];
  for (let shift = -MAX_SHIFT_MINUTES; shift <= MAX_SHIFT_MINUTES; shift += 1) {
    let compared = 0;
    let matched = 0;
    for (const observation of observations) {
      const bar = byMinute.get(minuteOfDay(observation.label) + shift);
      if (!bar) continue;
      compared += 1;
      if (sameOhlc(observation, bar)) matched += 1;
    }
    byShift.push({ shiftMinutes: shift, compared, matched });
  }

  const complete = byShift.filter((s) => s.matched === observations.length);
  if (complete.length === 0) return { verdict: "SEM_CORRESPONDENCIA", shiftMinutes: null, byShift, volumeMismatches: [] };
  if (complete.length > 1) return { verdict: "AMBIGUO", shiftMinutes: null, byShift, volumeMismatches: [] };

  const shift = complete[0]!.shiftMinutes;
  const volumeMismatches = observations
    .filter((o) => o.volume != null && !new Decimal(o.volume).eq(byMinute.get(minuteOfDay(o.label) + shift)!.volume))
    .map((o) => o.label);
  return { verdict: shift === 0 ? "MESMO_INTERVALO" : "DESLOCADO", shiftMinutes: shift, byShift, volumeMismatches };
}
