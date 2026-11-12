import type { CashLedgerEntry, LedgerEntryType, LedgerTransaction, MarketSegment } from "@bbdc/domain";
import type { DataSource, EntityManager } from "typeorm";
import {
  AuditLogSchema,
  CashLedgerSchema,
  TransactionReversalSchema,
  TransactionSchema,
  type AuditAction,
  type AuditLogRow,
  type CashEntryType,
  type CashLedgerRow,
} from "./schemas/portfolio.schema.js";

// Ticket 11 (DR-05/06/17): livro de lançamentos só de inserção. Regras de negócio ficam no @bbdc/domain e no caso de uso da API;
// aqui só leitura/gravação, sempre dentro de uma transação com trava única do livro.

/** Lançamento como está gravado, com o efeito no caixa e o estorno (se houver). */
export interface StoredTransaction {
  id: string;
  type: LedgerEntryType;
  symbol: string;
  market: MarketSegment;
  executionSymbol: string;
  quantity: number;
  unitPrice: string | null;
  fees: string | null;
  totalAmount: string;
  tradeDate: string | null;
  executedAt: Date | null;
  note: string | null;
  idempotencyKey: string | null;
  requestFingerprint: string | null;
  createdAt: Date;
  /** `null` no lançamento inicial: o saldo de abertura já é posterior a ele (DR-02). */
  cashEffect: string | null;
  reversal: { id: string; reason: string; createdAt: Date } | null;
}

export interface NewTransaction {
  type: LedgerEntryType;
  symbol: string;
  market: MarketSegment;
  executionSymbol: string;
  quantity: number;
  unitPrice: string | null;
  fees: string | null;
  totalAmount: string;
  tradeDate: string;
  executedAt: Date | null;
  note: string | null;
  idempotencyKey: string;
  requestFingerprint: string;
}

/** Movimento de caixa gravado junto com o lançamento ou com o estorno (`null` = evento sem caixa). */
export interface NewCashMovement {
  amount: string;
  reason: string;
  occurredAt: Date;
}

export interface NewAuditLog {
  actor: string;
  action: AuditAction;
  entityType: AuditLogRow["entityType"];
  entityId: string;
  reason: string | null;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  correlationId: string | null;
}

export interface StoredCashEntry {
  id: string;
  entryType: CashEntryType;
  amount: string;
  reason: string;
  occurredAt: Date;
  transactionId: string | null;
  reversalId: string | null;
}

/** O que o caso de uso faz dentro da transação do livro. */
export interface LedgerWriter {
  /** Livro efetivo (sem os estornados), na ordem em que foi lançado. */
  effectiveTransactions(): Promise<LedgerTransaction[]>;
  cashLedger(): Promise<CashLedgerEntry[]>;
  findTransaction(id: string): Promise<StoredTransaction | null>;
  findTransactionByIdempotencyKey(key: string): Promise<StoredTransaction | null>;
  /** Registro de auditoria de um lançamento/estorno (para responder igual a uma repetição idempotente). */
  auditOf(action: AuditAction, entityId: string): Promise<AuditLogRow | null>;
  insertTransaction(tx: NewTransaction, cash: NewCashMovement | null): Promise<StoredTransaction>;
  insertReversal(transactionId: string, reason: string, cash: NewCashMovement | null): Promise<{ id: string; createdAt: Date }>;
  insertAudit(entry: NewAuditLog): Promise<void>;
}

/** Trava única do livro (advisory lock da transação): dois registros nunca se cruzam. */
const LEDGER_LOCK = 7_340_011;

interface RawTransaction {
  id: string;
  type: LedgerEntryType;
  symbol: string;
  market: MarketSegment;
  execution_symbol: string;
  quantity: number;
  unit_price: string | null;
  fees: string | null;
  total_amount: string;
  trade_date: string | null;
  executed_at: Date | null;
  note: string | null;
  idempotency_key: string | null;
  request_fingerprint: string | null;
  created_at: Date;
  cash_amount: string | null;
  reversal_id: string | null;
  reversal_reason: string | null;
  reversal_created_at: Date | null;
}

const SELECT_TRANSACTIONS = `
  SELECT t.id, t.type, t.symbol, t.market, t.execution_symbol, t.quantity, t.unit_price, t.fees, t.total_amount,
         to_char(t.trade_date, 'YYYY-MM-DD') AS trade_date, t.executed_at, t.note, t.idempotency_key, t.request_fingerprint, t.created_at,
         c.amount AS cash_amount, r.id AS reversal_id, r.reason AS reversal_reason, r.created_at AS reversal_created_at
    FROM "transactions" t
    LEFT JOIN "cash_ledger" c ON c.transaction_id = t.id
    LEFT JOIN "transaction_reversals" r ON r.transaction_id = t.id`;

function toStored(row: RawTransaction): StoredTransaction {
  return {
    id: row.id,
    type: row.type,
    symbol: row.symbol,
    market: row.market,
    executionSymbol: row.execution_symbol,
    quantity: row.quantity,
    unitPrice: row.unit_price,
    fees: row.fees,
    totalAmount: row.total_amount,
    tradeDate: row.trade_date,
    executedAt: row.executed_at,
    note: row.note,
    idempotencyKey: row.idempotency_key,
    requestFingerprint: row.request_fingerprint,
    createdAt: row.created_at,
    cashEffect: row.cash_amount,
    reversal: row.reversal_id && row.reversal_reason && row.reversal_created_at ? { id: row.reversal_id, reason: row.reversal_reason, createdAt: row.reversal_created_at } : null,
  };
}

function toLedger(row: RawTransaction): LedgerTransaction {
  return { id: row.id, type: row.type, symbol: row.symbol, quantity: row.quantity, totalAmount: row.total_amount, tradeDate: row.trade_date };
}

async function effective(manager: EntityManager | DataSource): Promise<LedgerTransaction[]> {
  const rows = await manager.query<RawTransaction[]>(`${SELECT_TRANSACTIONS} WHERE r.id IS NULL ORDER BY t.created_at ASC, t.id ASC`);
  return rows.map(toLedger);
}

async function findOne(manager: EntityManager, where: string, value: string): Promise<StoredTransaction | null> {
  const [row] = await manager.query<RawTransaction[]>(`${SELECT_TRANSACTIONS} WHERE ${where} = $1`, [value]);
  return row ? toStored(row) : null;
}

async function listCash(manager: EntityManager | DataSource): Promise<StoredCashEntry[]> {
  const rows = await manager.getRepository<CashLedgerRow>(CashLedgerSchema).find({ order: { occurredAt: "ASC", createdAt: "ASC", id: "ASC" } });
  return rows.map((row) => ({
    id: row.id,
    entryType: row.entryType,
    amount: row.amount,
    reason: row.reason,
    occurredAt: row.occurredAt,
    transactionId: row.transactionId,
    reversalId: row.reversalId,
  }));
}

async function insertCash(manager: EntityManager, entryType: "TRANSACTION" | "REVERSAL", link: string, cash: NewCashMovement): Promise<void> {
  await manager
    .createQueryBuilder()
    .insert()
    .into(CashLedgerSchema)
    .values({
      entryType,
      amount: cash.amount,
      reason: cash.reason,
      occurredAt: cash.occurredAt,
      idempotencyKey: null,
      transactionId: entryType === "TRANSACTION" ? link : null,
      reversalId: entryType === "REVERSAL" ? link : null,
    })
    .execute();
}

function writerFor(manager: EntityManager): LedgerWriter {
  return {
    effectiveTransactions: () => effective(manager),
    cashLedger: async () => (await listCash(manager)).map((entry) => ({ type: entry.entryType, amount: entry.amount, occurredAt: entry.occurredAt })),
    findTransaction: (id) => findOne(manager, "t.id", id),
    findTransactionByIdempotencyKey: (key) => findOne(manager, "t.idempotency_key", key),
    auditOf: (action, entityId) => manager.getRepository<AuditLogRow>(AuditLogSchema).findOne({ where: { action, entityId } }),
    async insertTransaction(tx, cash) {
      const result = await manager.createQueryBuilder().insert().into(TransactionSchema).values(tx).returning(["id"]).execute();
      const id = (result.raw as Array<{ id: string }>)[0]!.id;
      if (cash) await insertCash(manager, "TRANSACTION", id, cash);
      return (await findOne(manager, "t.id", id))!;
    },
    async insertReversal(transactionId, reason, cash) {
      const result = await manager.createQueryBuilder().insert().into(TransactionReversalSchema).values({ transactionId, reason }).returning(["id", "created_at"]).execute();
      const row = (result.raw as Array<{ id: string; created_at: Date }>)[0]!;
      if (cash) await insertCash(manager, "REVERSAL", row.id, cash);
      return { id: row.id, createdAt: row.created_at };
    },
    async insertAudit(entry) {
      await manager.query(
        `INSERT INTO "audit_logs" ("actor", "action", "entity_type", "entity_id", "reason", "before", "after", "correlation_id")
         VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb, $8)`,
        [entry.actor, entry.action, entry.entityType, entry.entityId, entry.reason, JSON.stringify(entry.before), JSON.stringify(entry.after), entry.correlationId],
      );
    },
  };
}

/** Roda `work` numa transação com a trava do livro: ou grava lançamento + caixa + auditoria juntos, ou nada. */
export async function withLedger<T>(dataSource: DataSource, work: (writer: LedgerWriter) => Promise<T>): Promise<T> {
  return dataSource.transaction(async (manager) => {
    await manager.query("SELECT pg_advisory_xact_lock($1)", [LEDGER_LOCK]);
    return work(writerFor(manager));
  });
}

/** Livro efetivo para a Posição (DR-02): os estornados ficam de fora. */
export async function listEffectiveTransactions(dataSource: DataSource): Promise<LedgerTransaction[]> {
  return effective(dataSource);
}

export interface TransactionHistoryPage {
  rows: StoredTransaction[];
  nextCursor: string | null;
}

/** Histórico completo (com os estornados), do mais novo para o mais antigo; `cursor` = id do último item da página anterior. */
export async function listTransactionHistory(dataSource: DataSource, { limit, cursor }: { limit: number; cursor: string | null }): Promise<TransactionHistoryPage> {
  const params: unknown[] = [limit + 1];
  let where = "";
  if (cursor) {
    params.push(cursor);
    where = `WHERE (t.created_at, t.id) < (SELECT created_at, id FROM "transactions" WHERE id = $2)`;
  }
  const rows = await dataSource.query<RawTransaction[]>(`${SELECT_TRANSACTIONS} ${where} ORDER BY t.created_at DESC, t.id DESC LIMIT $1`, params);
  const page = rows.slice(0, limit).map(toStored);
  return { rows: page, nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null };
}

export async function listCashEntries(dataSource: DataSource): Promise<StoredCashEntry[]> {
  return listCash(dataSource);
}

export async function listAuditLogs(dataSource: DataSource, limit: number): Promise<AuditLogRow[]> {
  return dataSource.getRepository<AuditLogRow>(AuditLogSchema).find({ order: { occurredAt: "DESC", id: "DESC" }, take: limit });
}
