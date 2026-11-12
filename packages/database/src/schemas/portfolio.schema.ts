import type { LedgerEntryType, MarketSegment, NormalizedQuote, QuoteSourceName } from "@bbdc/domain";
import { EntitySchema } from "typeorm";

// Linhas como o banco as guarda. NUMERIC chega do driver `pg` como string decimal (nunca float).

export interface TransactionRow {
  id: string;
  type: LedgerEntryType;
  symbol: string;
  market: MarketSegment;
  executionSymbol: string;
  quantity: number;
  totalAmount: string;
  tradeDate: string | null;
  note: string | null;
  idempotencyKey: string | null;
  /** Ticket 11: preço por ação e taxas informados (o total continua sendo a verdade do livro). */
  unitPrice: string | null;
  fees: string | null;
  executedAt: Date | null;
  /** SHA-256 do corpo da requisição: mesma `Idempotency-Key` com outro corpo ⇒ 409. */
  requestFingerprint: string | null;
  createdAt: Date;
}

export const TransactionSchema = new EntitySchema<TransactionRow>({
  name: "Transaction",
  tableName: "transactions",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    type: { type: "text" },
    symbol: { type: "text" },
    market: { type: "text" },
    executionSymbol: { name: "execution_symbol", type: "text" },
    quantity: { type: "integer" },
    totalAmount: { name: "total_amount", type: "numeric", precision: 14, scale: 2 },
    tradeDate: { name: "trade_date", type: "date", nullable: true },
    note: { type: "text", nullable: true },
    idempotencyKey: { name: "idempotency_key", type: "text", nullable: true, unique: true },
    unitPrice: { name: "unit_price", type: "numeric", precision: 12, scale: 4, nullable: true },
    fees: { type: "numeric", precision: 14, scale: 2, nullable: true },
    executedAt: { name: "executed_at", type: "timestamptz", nullable: true },
    requestFingerprint: { name: "request_fingerprint", type: "text", nullable: true },
    createdAt: { name: "created_at", type: "timestamptz", createDate: true },
  },
});

/** Estorno (DR-06): tira o lançamento do livro efetivo; nada é apagado. */
export interface TransactionReversalRow {
  id: string;
  transactionId: string;
  reason: string;
  createdAt: Date;
}

export const TransactionReversalSchema = new EntitySchema<TransactionReversalRow>({
  name: "TransactionReversal",
  tableName: "transaction_reversals",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    transactionId: { name: "transaction_id", type: "uuid", unique: true },
    reason: { type: "text" },
    createdAt: { name: "created_at", type: "timestamptz", createDate: true },
  },
});

export type AuditAction = "TRANSACTION_CREATED" | "TRANSACTION_REVERSED";

/** Trilha de auditoria (DR-06, spec 080 Repudiation): quem, quando, antes/depois e motivo. Só inserção. */
export interface AuditLogRow {
  id: string;
  occurredAt: Date;
  actor: string;
  action: AuditAction;
  entityType: "transaction" | "transaction_reversal";
  entityId: string;
  reason: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  correlationId: string | null;
}

export const AuditLogSchema = new EntitySchema<AuditLogRow>({
  name: "AuditLog",
  tableName: "audit_logs",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    occurredAt: { name: "occurred_at", type: "timestamptz", createDate: true },
    actor: { type: "text" },
    action: { type: "text" },
    entityType: { name: "entity_type", type: "text" },
    entityId: { name: "entity_id", type: "uuid" },
    reason: { type: "text", nullable: true },
    before: { type: "jsonb", nullable: true },
    after: { type: "jsonb", nullable: true },
    correlationId: { name: "correlation_id", type: "text", nullable: true },
  },
});

export type CashEntryType = "BUDGET_SET" | "OPENING_BALANCE" | "CASH_RECONCILIATION" | "TRANSACTION" | "REVERSAL";

export interface CashLedgerRow {
  id: string;
  entryType: CashEntryType;
  amount: string;
  reason: string;
  occurredAt: Date;
  idempotencyKey: string | null;
  /** Ticket 11: movimento gerado por um lançamento (`TRANSACTION`) ou pelo estorno dele (`REVERSAL`). */
  transactionId: string | null;
  reversalId: string | null;
  createdAt: Date;
}

export const CashLedgerSchema = new EntitySchema<CashLedgerRow>({
  name: "CashLedgerEntry",
  tableName: "cash_ledger",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    entryType: { name: "entry_type", type: "text" },
    amount: { type: "numeric", precision: 14, scale: 2 },
    reason: { type: "text" },
    occurredAt: { name: "occurred_at", type: "timestamptz" },
    idempotencyKey: { name: "idempotency_key", type: "text", nullable: true, unique: true },
    transactionId: { name: "transaction_id", type: "uuid", nullable: true },
    reversalId: { name: "reversal_id", type: "uuid", nullable: true },
    createdAt: { name: "created_at", type: "timestamptz", createDate: true },
  },
});

export interface QuoteSnapshotRow {
  id: string;
  symbol: string;
  market: MarketSegment;
  source: QuoteSourceName;
  sourcePlan: string | null;
  declaredDelaySeconds: number | null;
  termsUrl: string | null;
  price: string;
  previousClose: string | null;
  priceType: NormalizedQuote["priceType"];
  marketTimestamp: Date | null;
  timestampSemantics: NormalizedQuote["timestampSemantics"];
  receivedAt: Date;
  createdAt: Date;
}

export const QuoteSnapshotSchema = new EntitySchema<QuoteSnapshotRow>({
  name: "QuoteSnapshot",
  tableName: "quote_snapshots",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    symbol: { type: "text" },
    market: { type: "text" },
    source: { type: "text" },
    sourcePlan: { name: "source_plan", type: "text", nullable: true },
    declaredDelaySeconds: { name: "declared_delay_seconds", type: "integer", nullable: true },
    termsUrl: { name: "terms_url", type: "text", nullable: true },
    price: { type: "numeric", precision: 12, scale: 4 },
    previousClose: { name: "previous_close", type: "numeric", precision: 12, scale: 4, nullable: true },
    priceType: { name: "price_type", type: "text" },
    marketTimestamp: { name: "market_timestamp", type: "timestamptz", nullable: true },
    timestampSemantics: { name: "timestamp_semantics", type: "text" },
    receivedAt: { name: "received_at", type: "timestamptz" },
    createdAt: { name: "created_at", type: "timestamptz", createDate: true },
  },
  uniques: [{ name: "uq_quote_snapshots_identity", columns: ["symbol", "market", "source", "marketTimestamp"] }],
});
