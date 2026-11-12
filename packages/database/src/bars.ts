import { toFixed2, type MarketSegment, type PriceBar, type QuoteSourceName } from "@bbdc/domain";
import { EntitySchema, In, type DataSource, type EntityManager } from "typeorm";
import { BAR_BACKFILL_JOB, BAR_RECONCILIATION_JOB, type JobRunRecord } from "./job-runs.js";
import { JobRunSchema, type JobRunRow } from "./schemas/job-run.schema.js";

export interface QuoteBarRow {
  id: string;
  symbol: string;
  market: MarketSegment;
  source: QuoteSourceName;
  barStart: Date;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  receivedAt: Date;
  createdAt: Date;
}

export const QuoteBarSchema = new EntitySchema<QuoteBarRow>({
  name: "QuoteBar",
  tableName: "quote_bars",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    symbol: { type: "text" },
    market: { type: "text" },
    source: { type: "text" },
    barStart: { name: "bar_start", type: "timestamptz" },
    open: { type: "numeric", precision: 12, scale: 4 },
    high: { type: "numeric", precision: 12, scale: 4 },
    low: { type: "numeric", precision: 12, scale: 4 },
    close: { type: "numeric", precision: 12, scale: 4 },
    volume: { type: "bigint" },
    receivedAt: { name: "received_at", type: "timestamptz" },
    createdAt: { name: "created_at", type: "timestamptz", createDate: true },
  },
  uniques: [{ name: "uq_quote_bars_identity", columns: ["symbol", "market", "source", "barStart"] }],
});

export interface SaveBarsInput {
  symbol: string;
  market: MarketSegment;
  source: QuoteSourceName;
  bars: readonly PriceBar[];
  receivedAt: Date;
}

export interface StoredBars {
  source: QuoteSourceName | null;
  bars: PriceBar[];
}

/** Grava barras M1; a mesma barra (símbolo, mercado, fonte, início) é atualizada — a corrente cresce até fechar. */
export async function saveBars(dataSource: DataSource, { symbol, market, source, bars, receivedAt }: SaveBarsInput): Promise<number> {
  if (bars.length === 0) return 0;
  await dataSource
    .getRepository<QuoteBarRow>(QuoteBarSchema)
    .createQueryBuilder()
    .insert()
    .values(bars.map((b) => ({ symbol, market, source, barStart: b.start, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume, receivedAt })))
    .orUpdate(["open", "high", "low", "close", "volume", "received_at"], ["symbol", "market", "source", "bar_start"])
    .execute();
  return bars.length;
}

export interface RewriteBarsInput {
  symbol: string;
  market: MarketSegment;
  source: QuoteSourceName;
  /** Barras regravadas (mesma identidade ⇒ substitui). */
  upsert: readonly PriceBar[];
  /** Inícios das barras a remover (só desta identidade símbolo/mercado/fonte). */
  remove: readonly Date[];
  receivedAt: Date;
}

export interface BarReconciliationCommit {
  /** Registro da conferência (status, horários, detalhes com o antes/depois de cada candle corrigido). */
  run: JobRunRecord;
  /** Candles do MT5 a gravar, por ativo: faltantes + divergentes na conferência; só faltantes em `insertMissingBars`. */
  writes: readonly SaveBarsInput[];
}

/**
 * Conferência pós-pregão (missão de consolidação, 11/11/2026, P1): o registro da execução — com o valor anterior de
 * cada candle divergente — é gravado ANTES da regravação e na MESMA transação. Falha em qualquer ponto desfaz tudo:
 * nunca há candle trocado sem registro, nem registro de conferência que não aconteceu. Sem migration (`details` é jsonb).
 */
export async function commitBarReconciliation(dataSource: DataSource, { run, writes }: BarReconciliationCommit): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const repository = manager.getRepository<JobRunRow>(JobRunSchema);
    const row: Omit<JobRunRow, "id"> = { jobName: BAR_RECONCILIATION_JOB, ...run, details: run.details ?? null };
    // Mesmo cast de `recordJobRun`: o TypeORM tipa `jsonb` como entidade parcial; o valor vai como JSON.
    await repository.insert(row as Parameters<typeof repository.insert>[0]);
    for (const write of writes) await upsertBars(manager, write);
  });
}

async function upsertBars(manager: EntityManager, { symbol, market, source, bars, receivedAt }: SaveBarsInput): Promise<void> {
  if (bars.length === 0) return;
  await manager
    .getRepository<QuoteBarRow>(QuoteBarSchema)
    .createQueryBuilder()
    .insert()
    .values(bars.map((b) => ({ symbol, market, source, barStart: b.start, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume, receivedAt })))
    .orUpdate(["open", "high", "low", "close", "volume", "received_at"], ["symbol", "market", "source", "bar_start"])
    .execute();
}

/**
 * Recuperação histórica (`pnpm bars:backfill`, 12/11/2026): insere SÓ candles ausentes, com INSERT puro — sem
 * `ON CONFLICT`. Um candle que já existe viola `uq_quote_bars_identity` e desfaz TUDO (todos os ativos e o registro):
 * nunca sobrescreve, apaga ou modifica o que está gravado. O registro (`bars.backfill`) vai na mesma transação.
 */
export async function insertMissingBars(dataSource: DataSource, { run, writes }: BarReconciliationCommit): Promise<number> {
  return dataSource.transaction(async (manager) => {
    const repository = manager.getRepository<JobRunRow>(JobRunSchema);
    const row: Omit<JobRunRow, "id"> = { jobName: BAR_BACKFILL_JOB, ...run, details: run.details ?? null };
    await repository.insert(row as Parameters<typeof repository.insert>[0]);
    let inserted = 0;
    for (const { symbol, market, source, bars, receivedAt } of writes) {
      if (bars.length === 0) continue;
      const result = await manager
        .getRepository<QuoteBarRow>(QuoteBarSchema)
        .createQueryBuilder()
        .insert()
        .values(bars.map((b) => ({ symbol, market, source, barStart: b.start, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume, receivedAt })))
        .execute();
      // `identifiers` sempre tem 1 item por valor enviado (revisão da sessão 17); `raw` são as linhas do RETURNING.
      const rows = Array.isArray(result.raw) ? result.raw.length : -1;
      if (rows !== bars.length) throw new Error(`${symbol}: ${rows} de ${bars.length} candles inseridos`);
      inserted += bars.length;
    }
    return inserted;
  });
}

/**
 * Correção explícita (ticket 43, `pnpm bars:fold-auction`): regrava e remove barras **numa transação** — o leilão
 * nunca fica contado duas vezes nem some pela metade. Só para correções revisadas; a coleta usa `saveBars`.
 */
export async function rewriteBars(dataSource: DataSource, { symbol, market, source, upsert, remove, receivedAt }: RewriteBarsInput): Promise<void> {
  await dataSource.transaction(async (manager) => {
    if (upsert.length > 0) {
      await manager
        .getRepository<QuoteBarRow>(QuoteBarSchema)
        .createQueryBuilder()
        .insert()
        .values(upsert.map((b) => ({ symbol, market, source, barStart: b.start, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume, receivedAt })))
        .orUpdate(["open", "high", "low", "close", "volume", "received_at"], ["symbol", "market", "source", "bar_start"])
        .execute();
    }
    if (remove.length > 0) await manager.getRepository<QuoteBarRow>(QuoteBarSchema).delete({ symbol, market, source, barStart: In([...remove]) });
  });
}

/** Início da barra mais recente do símbolo/mercado (qualquer fonte), ou `null`. */
export async function latestBarStart(dataSource: DataSource, symbol: string, market: MarketSegment): Promise<Date | null> {
  const row = await dataSource.getRepository<QuoteBarRow>(QuoteBarSchema).findOne({ where: { symbol, market }, order: { barStart: "DESC" } });
  return row?.barStart ?? null;
}

/** Fechamento da última barra antes de `before` (pregão anterior), ou `null`. */
export async function lastCloseBefore(dataSource: DataSource, symbol: string, market: MarketSegment, before: Date): Promise<string | null> {
  const row = await dataSource
    .getRepository<QuoteBarRow>(QuoteBarSchema)
    .createQueryBuilder("bar")
    .where("bar.symbol = :symbol AND bar.market = :market AND bar.barStart < :before", { symbol, market, before })
    .orderBy("bar.barStart", "DESC")
    .getOne();
  return row ? toFixed2(row.close) : null;
}

/** Barras M1 com `from <= início < to`, em ordem; preços normalizados para 2 casas (NUMERIC volta com 4). */
export async function listBars(dataSource: DataSource, symbol: string, market: MarketSegment, from: Date, to: Date): Promise<StoredBars> {
  const rows = await dataSource
    .getRepository<QuoteBarRow>(QuoteBarSchema)
    .createQueryBuilder("bar")
    .where("bar.symbol = :symbol AND bar.market = :market AND bar.barStart >= :from AND bar.barStart < :to", { symbol, market, from, to })
    .orderBy("bar.barStart", "ASC")
    .getMany();
  return {
    source: rows.at(-1)?.source ?? null,
    bars: rows.map((r) => ({ start: r.barStart, open: toFixed2(r.open), high: toFixed2(r.high), low: toFixed2(r.low), close: toFixed2(r.close), volume: String(r.volume) })),
  };
}

export interface SessionStatsRow {
  id: string;
  symbol: string;
  market: MarketSegment;
  source: QuoteSourceName;
  sessionDate: string;
  deals: number;
  receivedAt: Date;
  createdAt: Date;
}

export const SessionStatsSchema = new EntitySchema<SessionStatsRow>({
  name: "SessionStats",
  tableName: "session_stats",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    symbol: { type: "text" },
    market: { type: "text" },
    source: { type: "text" },
    sessionDate: { name: "session_date", type: "date" },
    deals: { type: "integer" },
    receivedAt: { name: "received_at", type: "timestamptz" },
    createdAt: { name: "created_at", type: "timestamptz", createDate: true },
  },
  uniques: [{ name: "uq_session_stats_identity", columns: ["symbol", "market", "source", "sessionDate"] }],
});

export interface SaveSessionDealsInput {
  symbol: string;
  market: MarketSegment;
  source: QuoteSourceName;
  /** Pregão AAAA-MM-DD (São Paulo). */
  sessionDate: string;
  deals: number;
  receivedAt: Date;
}

/** Negócios do pregão (ticket 42): um registro por pregão, atualizado enquanto o MT5 informa um número novo. */
export async function saveSessionDeals(dataSource: DataSource, { symbol, market, source, sessionDate, deals, receivedAt }: SaveSessionDealsInput): Promise<void> {
  await dataSource
    .getRepository<SessionStatsRow>(SessionStatsSchema)
    .createQueryBuilder()
    .insert()
    .values({ symbol, market, source, sessionDate, deals, receivedAt })
    .orUpdate(["deals", "received_at"], ["symbol", "market", "source", "session_date"])
    .execute();
}

/** Negócios gravados do pregão `sessionDate`, ou `null` se o MT5 não informou. */
export async function sessionDeals(dataSource: DataSource, symbol: string, market: MarketSegment, sessionDate: string): Promise<number | null> {
  const row = await dataSource.getRepository<SessionStatsRow>(SessionStatsSchema).findOne({ where: { symbol, market, sessionDate } });
  return row?.deals ?? null;
}
