import { Decimal, toFixed2, type DecimalString } from "./decimal.js";

/** Tipos de lançamento do livro de transações (GLOSSARY: Lançamento; DR-05, DR-17). O estorno não é um tipo: tira o original do livro efetivo. */
export type LedgerEntryType = "BUY" | "SELL" | "DIVIDEND" | "JCP" | "SPLIT" | "REVERSE_SPLIT" | "BONUS";

/** Lançamento ainda não gravado (o que o investidor informa). */
export interface LedgerDraft {
  type: LedgerEntryType;
  symbol: string;
  /** Ações compradas/vendidas; recebidas (SPLIT, BONUS) ou retiradas (REVERSE_SPLIT); com direito ao provento (DIVIDEND, JCP). */
  quantity: number;
  /** BUY: custo total efetivo (com as taxas informadas). SELL, DIVIDEND, JCP: valor líquido recebido. Eventos: `"0.00"`. */
  totalAmount: DecimalString;
  /** Pregão da operação (`AAAA-MM-DD`, São Paulo); `null` = anterior a qualquer pregão. */
  tradeDate: string | null;
}

/** Lançamento gravado e em vigor (não estornado), na ordem em que foi lançado. */
export interface LedgerTransaction extends LedgerDraft {
  id: string;
}

/** Posição de um símbolo depois de reprocessar o livro. */
export interface HoldingSnapshot {
  symbol: string;
  quantity: number;
  actualTotalCost: DecimalString;
  /** `null` sem quantidade. */
  averageCost: DecimalString | null;
  realizedPnl: DecimalString;
  incomeReceived: DecimalString;
}

/** Livro que não fecha: a operação tiraria mais ações do que havia naquele pregão. */
export interface InsufficientQuantity {
  code: "INSUFFICIENT_QUANTITY";
  available: number;
  requested: number;
  tradeDate: string | null;
}

/**
 * `NOT_FOUND`: o estorno aponta para um lançamento fora do livro efetivo (inexistente ou já estornado).
 * `NO_CASH_MOVEMENT`: o lançamento mexe no caixa, mas nenhum movimento foi gravado com ele (o inicial: o saldo de abertura já veio
 * líquido, DR-02) — estornar tiraria as ações sem devolver o dinheiro.
 */
export type LedgerError = InsufficientQuantity | { code: "NOT_FOUND" } | { code: "NO_CASH_MOVEMENT" };

export type LedgerPlan =
  | { ok: true; before: HoldingSnapshot; after: HoldingSnapshot; realizedPnl: DecimalString | null; cashEffect: DecimalString }
  | { ok: false; error: LedgerError };

interface State {
  quantity: number;
  cost: Decimal;
  realized: Decimal;
  income: Decimal;
}

function emptyState(): State {
  return { quantity: 0, cost: new Decimal(0), realized: new Decimal(0), income: new Decimal(0) };
}

function apply(state: State, tx: LedgerDraft): State | InsufficientQuantity {
  switch (tx.type) {
    case "BUY":
      return { ...state, quantity: state.quantity + tx.quantity, cost: state.cost.plus(tx.totalAmount) };
    // DR-17: proventos vão para o caixa e para o recebido, nunca para o custo nem para o P&L bruto.
    case "DIVIDEND":
    case "JCP":
      return { ...state, income: state.income.plus(tx.totalAmount) };
    // DR-17: eventos mudam a quantidade e preservam o custo total.
    case "SPLIT":
    case "BONUS":
      return { ...state, quantity: state.quantity + tx.quantity };
    case "REVERSE_SPLIT":
      // Grupamento nunca zera a posição: retirar tudo (ou mais) é erro de digitação.
      if (tx.quantity >= state.quantity) return { code: "INSUFFICIENT_QUANTITY", available: state.quantity, requested: tx.quantity, tradeDate: tx.tradeDate };
      return { ...state, quantity: state.quantity - tx.quantity };
    case "SELL": {
      if (tx.quantity > state.quantity) return { code: "INSUFFICIENT_QUANTITY", available: state.quantity, requested: tx.quantity, tradeDate: tx.tradeDate };
      // DR-05: o custo sai pelo médio (sem arredondar no meio); o realizado é o líquido menos esse custo.
      const costOut = state.cost.times(tx.quantity).dividedBy(state.quantity);
      return { ...state, quantity: state.quantity - tx.quantity, cost: state.cost.minus(costOut), realized: state.realized.plus(tx.totalAmount).minus(costOut) };
    }
  }
}

/** Ordem do livro: por pregão (`null` primeiro) e, no mesmo pregão, na ordem em que foi lançado (sort estável). */
function byTradeDate<T extends LedgerDraft>(transactions: readonly T[]): T[] {
  return [...transactions].sort((a, b) => (a.tradeDate ?? "").localeCompare(b.tradeDate ?? ""));
}

function replay(transactions: readonly LedgerDraft[], symbol: string): State | InsufficientQuantity {
  let state = emptyState();
  for (const tx of byTradeDate(transactions.filter((t) => t.symbol === symbol))) {
    const next = apply(state, tx);
    if ("code" in next) return next;
    state = next;
  }
  return state;
}

function snapshot(symbol: string, state: State): HoldingSnapshot {
  return {
    symbol,
    quantity: state.quantity,
    actualTotalCost: toFixed2(state.cost),
    averageCost: state.quantity === 0 ? null : toFixed2(state.cost.dividedBy(state.quantity)),
    realizedPnl: toFixed2(state.realized),
    incomeReceived: toFixed2(state.income),
  };
}

/** Efeito do lançamento no caixa (DR-02): compra sai do saldo não aplicado; venda e proventos entram pelo líquido; eventos não mexem. */
export function cashEffectOf(tx: LedgerDraft): DecimalString {
  switch (tx.type) {
    case "BUY":
      return toFixed2(new Decimal(tx.totalAmount).negated());
    case "SELL":
    case "DIVIDEND":
    case "JCP":
      return toFixed2(tx.totalAmount);
    case "SPLIT":
    case "REVERSE_SPLIT":
    case "BONUS":
      return "0.00";
  }
}

/** Antes/depois da posição e efeito no caixa de um lançamento novo, sem gravar nada (a tela de conferência usa o mesmo cálculo). */
export function planTransaction(ledger: readonly LedgerTransaction[], draft: LedgerDraft): LedgerPlan {
  const before = replay(ledger, draft.symbol);
  if ("code" in before) return { ok: false, error: before };
  const after = replay([...ledger, draft], draft.symbol);
  if ("code" in after) return { ok: false, error: after };
  const realizedPnl = draft.type === "SELL" ? toFixed2(after.realized.minus(before.realized)) : null;
  return { ok: true, before: snapshot(draft.symbol, before), after: snapshot(draft.symbol, after), realizedPnl, cashEffect: cashEffectOf(draft) };
}

/**
 * Estorno (DR-06): o original sai do livro efetivo e o livro inteiro é reprocessado — recusa se alguma operação
 * posterior deixar de fechar. O caixa recebe exatamente o inverso do movimento GRAVADO com o original (`recordedCashEffect`).
 */
export function planReversal(ledger: readonly LedgerTransaction[], transactionId: string, recordedCashEffect: DecimalString | null): LedgerPlan {
  const original = ledger.find((tx) => tx.id === transactionId);
  if (!original) return { ok: false, error: { code: "NOT_FOUND" } };
  if (recordedCashEffect === null && cashEffectOf(original) !== "0.00") return { ok: false, error: { code: "NO_CASH_MOVEMENT" } };
  const before = replay(ledger, original.symbol);
  if ("code" in before) return { ok: false, error: before };
  const after = replay(
    ledger.filter((tx) => tx.id !== transactionId),
    original.symbol,
  );
  if ("code" in after) return { ok: false, error: after };
  const realizedPnl = original.type === "SELL" ? toFixed2(after.realized.minus(before.realized)) : null;
  return {
    ok: true,
    before: snapshot(original.symbol, before),
    after: snapshot(original.symbol, after),
    realizedPnl,
    cashEffect: toFixed2(new Decimal(recordedCashEffect ?? "0").negated()),
  };
}

/** Posição de cada símbolo pelo livro efetivo inteiro (ordem de primeira aparição). Livro que não fecha ⇒ o erro. */
export function replayHoldings(ledger: readonly LedgerDraft[]): HoldingSnapshot[] | InsufficientQuantity {
  const holdings: HoldingSnapshot[] = [];
  for (const symbol of new Set(ledger.map((tx) => tx.symbol))) {
    const state = replay(ledger, symbol);
    if ("code" in state) return state;
    holdings.push(snapshot(symbol, state));
  }
  return holdings;
}

/** O que o investidor digita além do essencial: preço unitário e taxas são opcionais, mas, se vierem, têm de fechar com o total. */
export interface DraftAmounts {
  type: LedgerEntryType;
  quantity: number;
  unitPrice?: DecimalString | null | undefined;
  fees?: DecimalString | null | undefined;
  totalAmount: DecimalString;
  tradeDate: string;
}

export type DraftAmountsCheck =
  | { ok: true }
  | { ok: false; code: "TOTAL_MISMATCH"; expectedTotal: DecimalString }
  | { ok: false; code: "AMOUNT_REQUIRED" | "EVENT_WITH_AMOUNT" | "FUTURE_TRADE_DATE" };

const EVENTS: ReadonlySet<LedgerEntryType> = new Set(["SPLIT", "REVERSE_SPLIT", "BONUS"]);

/**
 * Conferência do lançamento antes do livro (DR-05/DR-17): compra = quantidade × preço + taxas; venda = quantidade × preço − taxas;
 * eventos sem valor; pregão nunca depois de `today` (São Paulo, `AAAA-MM-DD`).
 */
export function checkDraftAmounts(draft: DraftAmounts, today: string): DraftAmountsCheck {
  if (draft.tradeDate > today) return { ok: false, code: "FUTURE_TRADE_DATE" };
  const total = new Decimal(draft.totalAmount);
  if (EVENTS.has(draft.type)) {
    const hasAmount = !total.isZero() || draft.unitPrice != null || (draft.fees != null && !new Decimal(draft.fees).isZero());
    return hasAmount ? { ok: false, code: "EVENT_WITH_AMOUNT" } : { ok: true };
  }
  if (!total.greaterThan(0)) return { ok: false, code: "AMOUNT_REQUIRED" };
  if (draft.unitPrice == null || (draft.type !== "BUY" && draft.type !== "SELL")) return { ok: true };
  const gross = new Decimal(draft.unitPrice).times(draft.quantity);
  const fees = new Decimal(draft.fees ?? 0);
  const expected = toFixed2(draft.type === "BUY" ? gross.plus(fees) : gross.minus(fees));
  return expected === toFixed2(total) ? { ok: true } : { ok: false, code: "TOTAL_MISMATCH", expectedTotal: expected };
}
