import type { BarDto } from "@bbdc/contracts";
import { compareDecimal } from "@bbdc/ui";

export type CandleTrend = "up" | "down" | "flat";

/** Só o corpo: o doji (abertura = fechamento) é desenhado neutro, como o traço branco/cinza da corretora. */
export const isDoji = (bar: BarDto): boolean => compareDecimal(bar.close, bar.open) === 0;

/** Direção pelo corpo; `flat` num doji. */
export const bodyTrend = (bar: BarDto): CandleTrend => {
  const body = compareDecimal(bar.close, bar.open);
  return body > 0 ? "up" : body < 0 ? "down" : "flat";
};

/**
 * Direção do candle `index` como o Home Broker (prints do investidor de 10/11/2026), na regra do “tick zero”: o corpo
 * decide; num doji, vale a comparação com o fechamento do candle anterior; no mesmo preço, herda a última direção que
 * mudou (leilão das 18:05 a 13,31 depois de 17:54 13,32→13,31 ⇒ queda). Sem mudança no histórico, “estável”.
 * Strings decimais comparadas como texto (DR-01), nunca float.
 */
export function trendAt(bars: readonly BarDto[], index: number): CandleTrend {
  for (let i = index; i >= 0; i--) {
    const bar = bars[i]!;
    const body = bodyTrend(bar);
    if (body !== "flat") return body;
    const previous = bars[i - 1];
    if (!previous) return "flat";
    const versusPrevious = compareDecimal(bar.close, previous.close);
    if (versusPrevious !== 0) return versusPrevious > 0 ? "up" : "down";
  }
  return "flat";
}

/**
 * Candle do cabeçalho, igual ao Home Broker: o último em que o mouse passou (fica fixo ao sair); sem marca, ou marca de
 * outra série (mercado/tempo trocados), nenhum (“Abr –”). Lido da série atual, para o candle corrente acompanhar os 2 s.
 */
export const shownBar = (bars: readonly BarDto[], marked: BarDto | null): BarDto | undefined => (marked ? bars.find((b) => b.start === marked.start) : undefined);
