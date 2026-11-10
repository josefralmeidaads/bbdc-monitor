import { Decimal, toFixed2, type DecimalString } from "./decimal.js";

/** Lançamento do livro de transações (DR-02). Venda, proventos e eventos corporativos chegam no ticket 11. */
export interface Transaction {
  type: "BUY";
  symbol: string;
  quantity: number;
  /** Custo total efetivo desembolsado, já com taxas informadas pelo usuário. */
  totalAmount: DecimalString;
  /** Pregão da operação (`AAAA-MM-DD`, São Paulo); `null` = lançamento sem data, tratado como anterior a qualquer pregão. */
  tradeDate: string | null;
}

/** Movimento do livro de caixa (DR-02): define o orçamento ou altera o saldo não aplicado. */
export interface CashLedgerEntry {
  type: "BUDGET_SET" | "OPENING_BALANCE" | "CASH_RECONCILIATION";
  amount: DecimalString;
  occurredAt: Date;
}

export interface PortfolioInput {
  transactions: readonly Transaction[];
  cashLedger: readonly CashLedgerEntry[];
  /** Preço elegível (`latestEligiblePrice`, DR-04) que marca cada símbolo; ausente ⇒ posição sem valorização. */
  marks: Readonly<Record<string, DecimalString | undefined>>;
}

export interface HoldingValuation {
  markPrice: DecimalString;
  marketValue: DecimalString;
  grossPnl: DecimalString;
  /** `null` quando o custo é zero (% indefinido, exibir “—”). */
  grossPnlPct: DecimalString | null;
}

export interface Holding {
  symbol: string;
  quantity: number;
  actualTotalCost: DecimalString;
  /** `null` sem quantidade (custo médio indefinido). */
  averageCost: DecimalString | null;
  /** `null` sem preço elegível ⇒ DADOS_INSUFICIENTES na camada de aplicação. */
  valuation: HoldingValuation | null;
}

export interface CashPosition {
  budget: DecimalString | null;
  unappliedBalance: DecimalString;
  /** Momento da última reconciliação de caixa, se houver. */
  reconciledAt: Date | null;
}

export interface Portfolio {
  holdings: Holding[];
  cash: CashPosition;
}

const HUNDRED = new Decimal(100);

function valueHolding(quantity: number, cost: Decimal, price: DecimalString): HoldingValuation {
  const marketValue = new Decimal(price).times(quantity);
  const grossPnl = marketValue.minus(cost);
  return {
    markPrice: toFixed2(price),
    marketValue: toFixed2(marketValue),
    grossPnl: toFixed2(grossPnl),
    grossPnlPct: cost.isZero() ? null : toFixed2(grossPnl.dividedBy(cost).times(HUNDRED)),
  };
}

/**
 * Posição, P&L bruto não realizado (DR-03) e caixa (DR-02) derivados só dos livros e do preço elegível.
 * O preço médio exibido pela corretora nunca entra aqui.
 */
export function computePortfolio({ transactions, cashLedger, marks }: PortfolioInput): Portfolio {
  const bySymbol = new Map<string, { quantity: number; cost: Decimal }>();
  for (const tx of transactions) {
    const current = bySymbol.get(tx.symbol) ?? { quantity: 0, cost: new Decimal(0) };
    bySymbol.set(tx.symbol, { quantity: current.quantity + tx.quantity, cost: current.cost.plus(tx.totalAmount) });
  }

  const holdings = [...bySymbol].map(([symbol, { quantity, cost }]): Holding => {
    const mark = marks[symbol];
    return {
      symbol,
      quantity,
      actualTotalCost: toFixed2(cost),
      averageCost: quantity === 0 ? null : toFixed2(cost.dividedBy(quantity)),
      valuation: mark === undefined ? null : valueHolding(quantity, cost, mark),
    };
  });

  return { holdings, cash: computeCash(cashLedger) };
}

function computeCash(entries: readonly CashLedgerEntry[]): CashPosition {
  let budget: CashLedgerEntry | undefined;
  let reconciledAt: Date | null = null;
  let balance = new Decimal(0);
  for (const entry of entries) {
    if (entry.type === "BUDGET_SET") {
      if (!budget || entry.occurredAt >= budget.occurredAt) budget = entry;
      continue;
    }
    balance = balance.plus(entry.amount);
    if (entry.type === "CASH_RECONCILIATION" && (!reconciledAt || entry.occurredAt > reconciledAt)) reconciledAt = entry.occurredAt;
  }
  return { budget: budget ? toFixed2(new Decimal(budget.amount)) : null, unappliedBalance: toFixed2(balance), reconciledAt };
}
