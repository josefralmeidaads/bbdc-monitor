import type { MarketSegment, NormalizedQuote, QuoteSourceName } from "@bbdc/domain";
import { EntitySchema } from "typeorm";

// Linhas como o banco as guarda. NUMERIC chega do driver `pg` como string decimal (nunca float).

export interface TransactionRow {
  id: string;
  type: "BUY";
  symbol: string;
  market: MarketSegment;
  executionSymbol: string;
  quantity: number;
  totalAmount: string;
  tradeDate: string | null;
  note: string | null;
  idempotencyKey: string | null;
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
    createdAt: { name: "created_at", type: "timestamptz", createDate: true },
  },
});

export interface CashLedgerRow {
  id: string;
  entryType: "BUDGET_SET" | "OPENING_BALANCE" | "CASH_RECONCILIATION";
  amount: string;
  reason: string;
  occurredAt: Date;
  idempotencyKey: string | null;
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
