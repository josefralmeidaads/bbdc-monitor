import type { CashLedgerEntry, Transaction, MarketSegment, NormalizedQuote, QuoteSourceName } from "@bbdc/domain";
import type { DataSource } from "typeorm";
import { CashLedgerSchema, QuoteSnapshotSchema, TransactionSchema, type CashLedgerRow, type QuoteSnapshotRow, type TransactionRow } from "./schemas/portfolio.schema.js";

/** Cotação persistida: a normalizada + o id do snapshot (rastreável na recomendação). */
export interface StoredQuote extends NormalizedQuote {
  id: string;
}

export interface SaveQuoteResult {
  id: string;
  /** `false` ⇒ já existia o mesmo `(symbol, market, source, marketTimestamp)`: no-op idempotente (spec 040). */
  inserted: boolean;
}

export async function listTransactions(dataSource: DataSource): Promise<Transaction[]> {
  const rows = await dataSource.getRepository<TransactionRow>(TransactionSchema).find({ order: { createdAt: "ASC", id: "ASC" } });
  return rows.map((row) => ({ type: row.type, symbol: row.symbol, quantity: row.quantity, totalAmount: row.totalAmount, tradeDate: row.tradeDate }));
}

export async function listCashLedger(dataSource: DataSource): Promise<CashLedgerEntry[]> {
  const rows = await dataSource.getRepository<CashLedgerRow>(CashLedgerSchema).find({ order: { occurredAt: "ASC", id: "ASC" } });
  return rows.map((row) => ({ type: row.entryType, amount: row.amount, occurredAt: row.occurredAt }));
}

function toStoredQuote(row: QuoteSnapshotRow): StoredQuote {
  return {
    id: row.id,
    symbol: row.symbol,
    market: row.market,
    price: row.price,
    previousClose: row.previousClose,
    priceType: row.priceType,
    marketTimestamp: row.marketTimestamp,
    timestampSemantics: row.timestampSemantics,
    receivedAt: row.receivedAt,
    source: { name: row.source, plan: row.sourcePlan, declaredDelaySeconds: row.declaredDelaySeconds, termsUrl: row.termsUrl },
  };
}

/**
 * Persiste o snapshot de forma idempotente. Mesmo `marketTimestamp` com outro preço mantém o primeiro
 * (o registro de `provider_inconsistency` chega com a coleta real, ticket 09).
 */
export async function saveQuoteSnapshot(dataSource: DataSource, quote: NormalizedQuote): Promise<SaveQuoteResult> {
  const repository = dataSource.getRepository<QuoteSnapshotRow>(QuoteSnapshotSchema);
  const result = await repository
    .createQueryBuilder()
    .insert()
    .values({
      symbol: quote.symbol,
      market: quote.market,
      source: quote.source.name,
      sourcePlan: quote.source.plan,
      declaredDelaySeconds: quote.source.declaredDelaySeconds,
      termsUrl: quote.source.termsUrl,
      price: quote.price,
      previousClose: quote.previousClose,
      priceType: quote.priceType,
      marketTimestamp: quote.marketTimestamp,
      timestampSemantics: quote.timestampSemantics,
      receivedAt: quote.receivedAt,
    })
    .orIgnore()
    .returning(["id"])
    .execute();

  const insertedId = (result.raw as Array<{ id: string }>)[0]?.id;
  if (insertedId) return { id: insertedId, inserted: true };

  // No PostgreSQL, NULL não colide em UNIQUE: só um snapshot com horário informado chega aqui.
  if (!quote.marketTimestamp) throw new Error("Snapshot sem marketTimestamp não deveria colidir.");
  const existing = await repository.findOneOrFail({
    where: { symbol: quote.symbol, market: quote.market, source: quote.source.name, marketTimestamp: quote.marketTimestamp },
    select: { id: true },
  });
  return { id: existing.id, inserted: false };
}

export interface EligibleQuoteOptions {
  /** Fontes que nunca marcam a posição neste ambiente (ex.: `FAKE` fora de dev/teste). */
  excludeSources?: readonly QuoteSourceName[];
}

/**
 * Preço elegível (DR-04): snapshot do símbolo/mercado com `marketTimestamp` informado, o mais recente por
 * `marketTimestamp` (nunca por `receivedAt`). A qualidade (`classifyFreshness`) é aplicada por quem lê.
 */
export async function latestEligibleQuote(
  dataSource: DataSource,
  symbol: string,
  market: MarketSegment,
  { excludeSources = [] }: EligibleQuoteOptions = {},
): Promise<StoredQuote | null> {
  const query = dataSource
    .getRepository<QuoteSnapshotRow>(QuoteSnapshotSchema)
    .createQueryBuilder("quote")
    .where("quote.symbol = :symbol AND quote.market = :market AND quote.marketTimestamp IS NOT NULL", { symbol, market });
  if (excludeSources.length > 0) query.andWhere("quote.source NOT IN (:...excludeSources)", { excludeSources: [...excludeSources] });
  const row = await query
    .orderBy("quote.marketTimestamp", "DESC")
    .addOrderBy("quote.receivedAt", "ASC")
    .getOne();
  return row ? toStoredQuote(row) : null;
}
