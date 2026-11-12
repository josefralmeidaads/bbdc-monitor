import { Decimal, toFixed2, type DecimalString } from "./decimal.js";
import { replayHoldings, type LedgerDraft } from "./ledger.js";

/** Lançamento em vigor do livro de transações (DR-02; tipos e efeitos em `ledger.ts`, ticket 11). */
export type Transaction = LedgerDraft;

/**
 * Movimento do livro de caixa (DR-02): define o orçamento ou altera o saldo não aplicado. `TRANSACTION`/`REVERSAL` (ticket 11):
 * efeito de um lançamento e do estorno dele, gravados juntos com o lançamento.
 */
export interface CashLedgerEntry {
  type: "BUDGET_SET" | "OPENING_BALANCE" | "CASH_RECONCILIATION" | "TRANSACTION" | "REVERSAL";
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
  /** P&L realizado das vendas (DR-05), separado do bruto. */
  realizedPnl: DecimalString;
  /** Proventos líquidos recebidos (DR-17), fora do P&L bruto. */
  incomeReceived: DecimalString;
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

function valueHolding(quantity: number, cost: DecimalString, price: DecimalString): HoldingValuation {
  const marketValue = new Decimal(price).times(quantity);
  const grossPnl = marketValue.minus(cost);
  return {
    markPrice: toFixed2(price),
    marketValue: toFixed2(marketValue),
    grossPnl: toFixed2(grossPnl),
    grossPnlPct: new Decimal(cost).isZero() ? null : toFixed2(grossPnl.dividedBy(cost).times(HUNDRED)),
  };
}

/**
 * Posição, P&L bruto não realizado (DR-03) e caixa (DR-02) derivados só dos livros e do preço elegível.
 * O preço médio exibido pela corretora nunca entra aqui.
 */
export function computePortfolio({ transactions, cashLedger, marks }: PortfolioInput): Portfolio {
  const replayed = replayHoldings(transactions);
  // O livro gravado sempre fecha (cada lançamento e estorno é conferido antes de gravar): se não fechar, é dado corrompido.
  if (!Array.isArray(replayed)) throw new Error(`Livro de transações não fecha: ${JSON.stringify(replayed)}`);

  const holdings = replayed.map((holding): Holding => {
    const mark = marks[holding.symbol];
    return { ...holding, valuation: mark === undefined ? null : valueHolding(holding.quantity, holding.actualTotalCost, mark) };
  });

  return { holdings, cash: computeCash(cashLedger) };
}

/** Saldo não aplicado antes e depois de um movimento (tela de conferência e resposta do lançamento/estorno). */
export function planCash(cashLedger: readonly CashLedgerEntry[], cashEffect: DecimalString): { cashBefore: DecimalString; cashAfter: DecimalString } {
  const cashBefore = computeCash(cashLedger).unappliedBalance;
  return { cashBefore, cashAfter: toFixed2(new Decimal(cashBefore).plus(cashEffect)) };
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
