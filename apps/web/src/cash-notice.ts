import { directionOf, formatBrl } from "./format.js";

/**
 * Aviso de caixa negativo (sessão 17, 12/11/2026; pendência do ticket 11). O saldo não aplicado vem dos livros
 * (servidor); abaixo de zero significa que os lançamentos somam mais compras do que o dinheiro informado — não é
 * perda de mercado. O app só avisa: não corrige o caixa, não inventa movimento e não bloqueia lançamento.
 * Devolve o valor escrito como dinheiro ("−R$ 40,00") ou `null` se o saldo é zero ou positivo. Nunca usa `number`.
 */
export function negativeCash(balance: string): string | null {
  return directionOf(balance) === "down" ? formatBrl(balance) : null;
}
