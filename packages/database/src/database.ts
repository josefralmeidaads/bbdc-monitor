import type { CashLedgerEntry, Transaction, MarketSegment, NormalizedQuote } from "@bbdc/domain";
import type { DataSource } from "typeorm";
import { createDataSource } from "./data-source.js";
import { describeDatabaseError } from "./errors.js";
import { lastHeartbeatAt, lastJobRun, QUOTE_COLLECTION_JOB, REALTIME_COLLECTION_JOB, recordHeartbeat, recordJobRun, type JobRunRecord } from "./job-runs.js";
import { latestEligibleQuote, listCashLedger, listTransactions, saveQuoteSnapshot, type EligibleQuoteOptions, type SaveQuoteResult, type StoredQuote } from "./portfolio.js";
import { seedInitialPortfolio, type SeedResult } from "./seed.js";

export type DatabasePing = { status: "up"; latencyMs: number } | { status: "down"; message: string };

/**
 * Fachada opaca do banco: o resto do monorepo nunca vê o TypeORM (ADR-0002).
 * A conexão é aberta sob demanda e reaberta depois de quedas.
 */
export interface Database {
  ping(): Promise<DatabasePing>;
  lastHeartbeatAt(): Promise<Date | null>;
  recordHeartbeat(at?: Date): Promise<void>;
  /** Execução da coleta de cotações (sucesso ou motivo de não coletar), lida pelo /health. */
  recordQuoteCollection(run: JobRunRecord): Promise<void>;
  lastQuoteCollection(): Promise<JobRunRecord | null>;
  /** Estado da leitura do MT5 (ADR-0010). */
  recordRealtimeCollection(run: JobRunRecord): Promise<void>;
  lastRealtimeCollection(): Promise<JobRunRecord | null>;
  /** Livro de transações completo, em ordem de lançamento. */
  listTransactions(): Promise<Transaction[]>;
  /** Livro de caixa completo, em ordem de ocorrência. */
  listCashLedger(): Promise<CashLedgerEntry[]>;
  saveQuoteSnapshot(quote: NormalizedQuote): Promise<SaveQuoteResult>;
  latestEligibleQuote(symbol: string, market: MarketSegment, options?: EligibleQuoteOptions): Promise<StoredQuote | null>;
  /** Lançamentos iniciais da carteira (DR-02); idempotente. */
  seedInitialPortfolio(): Promise<SeedResult>;
  close(): Promise<void>;
}

export interface CreateDatabaseOptions {
  url: string;
  connectTimeoutMs?: number;
}

class TypeOrmDatabase implements Database {
  constructor(private readonly dataSource: DataSource) {}

  private async connected(): Promise<DataSource> {
    if (!this.dataSource.isInitialized) await this.dataSource.initialize();
    return this.dataSource;
  }

  async ping(): Promise<DatabasePing> {
    const started = performance.now();
    try {
      await (await this.connected()).query("SELECT 1");
      return { status: "up", latencyMs: Math.round(performance.now() - started) };
    } catch (error) {
      return { status: "down", message: describeDatabaseError(error) };
    }
  }

  async lastHeartbeatAt(): Promise<Date | null> {
    return lastHeartbeatAt(await this.connected());
  }

  async recordHeartbeat(at: Date = new Date()): Promise<void> {
    await recordHeartbeat(await this.connected(), at);
  }

  async recordQuoteCollection(run: JobRunRecord): Promise<void> {
    await recordJobRun(await this.connected(), QUOTE_COLLECTION_JOB, run);
  }

  async lastQuoteCollection(): Promise<JobRunRecord | null> {
    return lastJobRun(await this.connected(), QUOTE_COLLECTION_JOB);
  }

  async recordRealtimeCollection(run: JobRunRecord): Promise<void> {
    await recordJobRun(await this.connected(), REALTIME_COLLECTION_JOB, run);
  }

  async lastRealtimeCollection(): Promise<JobRunRecord | null> {
    return lastJobRun(await this.connected(), REALTIME_COLLECTION_JOB);
  }

  async listTransactions(): Promise<Transaction[]> {
    return listTransactions(await this.connected());
  }

  async listCashLedger(): Promise<CashLedgerEntry[]> {
    return listCashLedger(await this.connected());
  }

  async saveQuoteSnapshot(quote: NormalizedQuote): Promise<SaveQuoteResult> {
    return saveQuoteSnapshot(await this.connected(), quote);
  }

  async latestEligibleQuote(symbol: string, market: MarketSegment, options?: EligibleQuoteOptions): Promise<StoredQuote | null> {
    return latestEligibleQuote(await this.connected(), symbol, market, options);
  }

  async seedInitialPortfolio(): Promise<SeedResult> {
    return seedInitialPortfolio(await this.connected());
  }

  async close(): Promise<void> {
    if (this.dataSource.isInitialized) await this.dataSource.destroy();
  }
}

export function createDatabase({ url, connectTimeoutMs }: CreateDatabaseOptions): Database {
  return new TypeOrmDatabase(createDataSource(connectTimeoutMs === undefined ? { url } : { url, connectTimeoutMs }));
}

const TEST_DATABASE_NAME = /\/bbdc_test(\?|$)/;

/**
 * Só para testes de integração: aplica migrations e esvazia as tabelas.
 * Recusa qualquer banco que não seja o `bbdc_test` (proteção contra apagar dados reais).
 */
export async function prepareTestDatabase(url: string): Promise<Database> {
  if (!TEST_DATABASE_NAME.test(url)) throw new Error("prepareTestDatabase só aceita o banco bbdc_test.");
  const dataSource = createDataSource({ url });
  await dataSource.initialize();
  await dataSource.runMigrations({ transaction: "each" });
  await dataSource.query(`TRUNCATE TABLE "job_runs", "transactions", "cash_ledger", "quote_snapshots"`);
  return new TypeOrmDatabase(dataSource);
}
