import { Decimal, toFixed2, type DecimalString } from "./decimal.js";
import type { Transaction } from "./portfolio.js";

export interface DayResultInput {
  transactions: readonly Transaction[];
  symbol: string;
  /** Pregão (`AAAA-MM-DD`, São Paulo): só a quantidade comprada em pregões anteriores conta (`qtyAtSessionOpen`). */
  sessionDate: string;
  price: DecimalString;
  previousClose: DecimalString | null;
}

export interface DayResult {
  /** Quantidade na abertura do pregão. */
  quantity: number;
  /** Fechamento do pregão anterior: a base do dia (linha da posição no gráfico). */
  reference: DecimalString;
  dayResult: DecimalString;
  /** Sobre `quantity × reference` (DR-07); a XP usa o valor aplicado e pode mostrar outro %. */
  dayPct: DecimalString;
}

/** DR-07: `dayResult = qtyAtSessionOpen × (price − previousClose)`. `null` sem posição na abertura ou sem fechamento anterior. */
export function computeDayResult({ transactions, symbol, sessionDate, price, previousClose }: DayResultInput): DayResult | null {
  if (previousClose === null) return null;
  const quantity = transactions.filter((t) => t.symbol === symbol && (t.tradeDate === null || t.tradeDate < sessionDate)).reduce((sum, t) => sum + t.quantity, 0);
  if (quantity <= 0) return null;
  const base = new Decimal(previousClose).times(quantity);
  const result = new Decimal(price).minus(previousClose).times(quantity);
  return { quantity, reference: toFixed2(previousClose), dayResult: toFixed2(result), dayPct: toFixed2(result.dividedBy(base).times(100)) };
}
