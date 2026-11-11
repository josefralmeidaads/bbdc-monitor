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
 * Cor da etiqueta do último preço como a corretora (prints do investidor de 10/11/2026 às 23:1x; decisão dele: “igual à
 * XP”): o último candle fechou igual ou acima da abertura ⇒ alta (verde); abaixo ⇒ queda. O leilão das 18:05
 * (13,31 → 13,31) fica verde. Obs.: a cor da XP alternou entre prints com os mesmos dados (ticket 41 → 42).
 * Strings decimais comparadas como texto (DR-01), nunca float.
 */
export const tagTrend = (bar: BarDto): Exclude<CandleTrend, "flat"> => (compareDecimal(bar.close, bar.open) >= 0 ? "up" : "down");

/**
 * Candle do cabeçalho, igual ao Home Broker: o último em que o mouse passou (fica fixo ao sair); sem marca, ou marca de
 * outra série (mercado/tempo trocados), nenhum (“Abr –”). Lido da série atual, para o candle corrente acompanhar os 2 s.
 */
export const shownBar = (bars: readonly BarDto[], marked: BarDto | null): BarDto | undefined => (marked ? bars.find((b) => b.start === marked.start) : undefined);
