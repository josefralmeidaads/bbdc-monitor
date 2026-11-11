import { Decimal, toFixed2, type DecimalString } from "./decimal.js";
import type { MarketSegment } from "./market-data.js";

/** São Paulo: UTC−3 fixo (sem horário de verão desde 2019), igual ao calendário B3. Único lugar no backend. */
export const SAO_PAULO_OFFSET_MS = -3 * 3_600_000;

/** Pregão `AAAA-MM-DD` de um instante, no relógio de São Paulo. */
export function saoPauloDate(at: Date): string {
  return new Date(at.getTime() + SAO_PAULO_OFFSET_MS).toISOString().slice(0, 10);
}

/**
 * Horário em que a corretora passa a usar o fechamento do dia como “fechamento anterior” do pregão seguinte (variação
 * 0,00%). Observado nos prints do Home Broker de 10/11/2026 (21:47 ainda não; 21:51 já); sem fonte oficial — ajustar
 * se um print mostrar outro horário.
 */
const REFERENCE_ROLLOVER_SP = "21:50";

/** A referência do pregão `sessionDate` já virou (a partir das 21:50 de SP desse dia, até o próximo pregão)? */
export function referenceRolledOver(sessionDate: string, now: Date): boolean {
  return now.getTime() >= Date.parse(`${sessionDate}T${REFERENCE_ROLLOVER_SP}:00.000-03:00`);
}

/** Símbolo com “F” é o mercado fracionário do mesmo ativo (BBDC3F ⇒ BBDC3, ADR-0006 §4). */
export function marketOf(symbol: string): MarketSegment {
  return symbol.endsWith("F") ? "FRACIONARIO" : "LOTE_PADRAO";
}

/** Ativo da carteira por trás do símbolo negociado (a posição é do ativo, comprada no lote ou no fracionário). */
export function assetOf(symbol: string): string {
  return symbol.replace(/F$/, "");
}

/** Variação percentual de `from` para `to`, 2 casas (“1.19” = +1,19%). `from` precisa ser diferente de zero. */
export function percentChange(from: DecimalString, to: DecimalString): DecimalString {
  return toFixed2(new Decimal(to).minus(from).div(from).times(100));
}
