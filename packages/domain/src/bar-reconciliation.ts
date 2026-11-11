import { Decimal } from "./decimal.js";
import type { PriceBar } from "./price-bars.js";

/** Resultado da conferência de um pregão: o MT5 é a referência; o banco deve ter os mesmos minutos e valores. */
export interface BarReconciliation {
  providerBars: number;
  storedBars: number;
  /** Minutos que o MT5 tem e o banco não (buraco). Minuto ausente nos dois = sem negócio, não é buraco. */
  missing: Date[];
  /** Minutos presentes nos dois com OHLCV diferente (ex.: barra regravada pelo leilão depois que o coletor passou). */
  changed: Date[];
  /** Minutos que só o banco tem: acusados, nunca apagados em silêncio. */
  extra: Date[];
  /**
   * Candles do leilão de fechamento que o banco guarda separados (18:05, como a corretora) e que o MT5 passou a
   * somar na última barra do pregão (17:54). Soma exata ⇒ mesmo dado: nada a regravar nem a acusar.
   */
  auctionFolded: Date[];
  /** Barras do MT5 a regravar (faltantes + divergentes), em ordem. */
  toWrite: PriceBar[];
}

const byStart = (a: PriceBar, b: PriceBar) => a.start.getTime() - b.start.getTime();

function sameBar(a: PriceBar, b: PriceBar): boolean {
  return (
    new Decimal(a.open).eq(b.open) &&
    new Decimal(a.high).eq(b.high) &&
    new Decimal(a.low).eq(b.low) &&
    new Decimal(a.close).eq(b.close) &&
    new Decimal(a.volume).eq(b.volume)
  );
}

/** Compara as barras M1 gravadas com as do provedor para o mesmo intervalo (pura, sem I/O). */
export function reconcileBars(stored: readonly PriceBar[], provider: readonly PriceBar[]): BarReconciliation {
  const storedByStart = new Map(stored.map((b) => [b.start.getTime(), b]));
  const providerStarts = new Set(provider.map((b) => b.start.getTime()));
  const missing: Date[] = [];
  const changed: Date[] = [];
  const toWrite: PriceBar[] = [];
  for (const bar of [...provider].sort(byStart)) {
    const mine = storedByStart.get(bar.start.getTime());
    if (!mine) missing.push(bar.start);
    else if (!sameBar(mine, bar)) changed.push(bar.start);
    else continue;
    toWrite.push(bar);
  }
  const extraBars = [...stored].sort(byStart).filter((b) => !providerStarts.has(b.start.getTime()));
  const result = { providerBars: provider.length, storedBars: stored.length, missing, changed, extra: extraBars.map((b) => b.start), auctionFolded: [] as Date[], toWrite };
  return foldClosingAuction(result, storedByStart, extraBars, provider);
}

/** Barra única equivalente a `bars` em sequência (abertura da 1ª, máx./mín., fechamento da última, volume somado). */
function combine(bars: readonly PriceBar[]): PriceBar {
  const first = bars[0]!;
  return {
    start: first.start,
    open: first.open,
    high: Decimal.max(...bars.map((b) => b.high)).toString(),
    low: Decimal.min(...bars.map((b) => b.low)).toString(),
    close: bars.at(-1)!.close,
    volume: bars.reduce((sum, b) => sum.plus(b.volume), new Decimal(0)).toString(),
  };
}

function foldClosingAuction(result: BarReconciliation, storedByStart: Map<number, PriceBar>, extraBars: readonly PriceBar[], provider: readonly PriceBar[]): BarReconciliation {
  const last = [...provider].sort(byStart).at(-1);
  if (!last) return result;
  const after = extraBars.filter((b) => b.start.getTime() > last.start.getTime());
  const mine = storedByStart.get(last.start.getTime());
  if (after.length === 0 || !mine || !result.changed.some((d) => d.getTime() === last.start.getTime())) return result;
  if (!sameBar(combine([mine, ...after]), last)) {
    // Ambíguo (barra só do banco depois do fim do MT5): regravar a última somaria o leilão duas vezes. Só acusa.
    return { ...result, toWrite: result.toWrite.filter((b) => b.start.getTime() !== last.start.getTime()) };
  }
  const folded = new Set(after.map((b) => b.start.getTime()));
  return {
    ...result,
    changed: result.changed.filter((d) => d.getTime() !== last.start.getTime()),
    extra: result.extra.filter((d) => !folded.has(d.getTime())),
    auctionFolded: after.map((b) => b.start),
    toWrite: result.toWrite.filter((b) => b.start.getTime() !== last.start.getTime()),
  };
}
