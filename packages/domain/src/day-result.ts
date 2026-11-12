import { Decimal, toFixed2, type DecimalString } from "./decimal.js";
import { replayHoldings } from "./ledger.js";
import type { Transaction } from "./portfolio.js";

export interface DayResultInput {
  transactions: readonly Transaction[];
  symbol: string;
  /** Pregão (`AAAA-MM-DD`, São Paulo) da cotação: lançamentos de pregões posteriores não entram. */
  sessionDate: string;
  price: DecimalString;
  /** Fechamento do pregão anterior (lote padrão): o valor de partida das ações da abertura. */
  previousClose: DecimalString | null;
}

export interface DayResult {
  /** Quantidade ATUAL (abertura ± operações e eventos do pregão): o “75 C” da linha da posição. */
  quantity: number;
  /**
   * Referência do dia: o preço que zera o resultado do dia = (abertura × fechamento anterior + compras do dia − vendas do
   * dia) ÷ quantidade atual. Sem operação no pregão, é o próprio fechamento anterior. É a linha tracejada do gráfico.
   */
  reference: DecimalString;
  dayResult: DecimalString;
  /** Sobre o capital do dia: abertura × fechamento anterior + o que foi pago nas compras do pregão. */
  dayPct: DecimalString;
}

const isOnOrBefore = (sessionDate: string) => (t: Transaction) => t.tradeDate === null || t.tradeDate <= sessionDate;

function quantityOf(transactions: readonly Transaction[], symbol: string): number {
  const replayed = replayHoldings(transactions.filter((t) => t.symbol === symbol));
  // O livro gravado sempre fecha (conferido antes de gravar): se não fechar, é dado corrompido — nunca “sem resultado”.
  if (!Array.isArray(replayed)) throw new Error(`Livro de transações não fecha: ${JSON.stringify(replayed)}`);
  return replayed[0]?.quantity ?? 0;
}

/**
 * DR-07 v2 (decisão do investidor em 11/11/2026, depois da 1ª compra no meio do pregão): o resultado REAL do dia =
 * valor agora − valor na abertura − compras do pregão (custo pago) + vendas do pregão (líquido).
 * `valor na abertura = quantidade na abertura × fechamento anterior`. Proventos ficam fora (DR-17); eventos corporativos só
 * mudam a quantidade. Sem operação no dia, é a regra antiga: `quantidade × (preço − fechamento anterior)`.
 * `null` sem posição agora (venda total) ou sem fechamento anterior para as ações da abertura — nunca zero inventado.
 */
export function computeDayResult({ transactions, symbol, sessionDate, price, previousClose }: DayResultInput): DayResult | null {
  const ledger = transactions.filter((t) => t.symbol === symbol && isOnOrBefore(sessionDate)(t));
  const atOpen = quantityOf(
    ledger.filter((t) => t.tradeDate === null || t.tradeDate < sessionDate),
    symbol,
  );
  const now = quantityOf(ledger, symbol);
  if (now <= 0) return null;
  if (atOpen > 0 && previousClose === null) return null;

  const today = ledger.filter((t) => t.tradeDate === sessionDate);
  const sum = (type: Transaction["type"]) => today.filter((t) => t.type === type).reduce((total, t) => total.plus(t.totalAmount), new Decimal(0));
  const openValue = new Decimal(previousClose ?? 0).times(atOpen);
  const bought = sum("BUY");
  const sold = sum("SELL");

  const dayResult = new Decimal(price).times(now).minus(openValue).minus(bought).plus(sold);
  const capital = openValue.plus(bought);
  if (capital.isZero()) return null;
  return {
    quantity: now,
    reference: toFixed2(openValue.plus(bought).minus(sold).dividedBy(now)),
    dayResult: toFixed2(dayResult),
    dayPct: toFixed2(dayResult.dividedBy(capital).times(100)),
  };
}
