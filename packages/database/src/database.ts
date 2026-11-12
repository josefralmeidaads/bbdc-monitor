import { createSession, findActiveSession, getCredential, registerLoginFailure, renewSession, resetLoginFailures, revokeSession, setPasswordHash, type ActiveSession, type NewSession, type StoredCredential } from "./auth.js";
import type { CashLedgerEntry, LedgerTransaction, MarketSegment, NormalizedQuote } from "@bbdc/domain";
import type { DataSource } from "typeorm";
import { createDataSource } from "./data-source.js";
import { describeDatabaseError } from "./errors.js";
import { lastHeartbeatAt, lastJobRun, lastSucceededJobRun, REALTIME_COLLECTION_JOB, recordHeartbeat, recordJobRun, type JobName, type JobRunRecord } from "./job-runs.js";
import { listAuditLogs, listCashEntries, listEffectiveTransactions, listTransactionHistory, withLedger, type LedgerWriter, type StoredCashEntry, type TransactionHistoryPage } from "./ledger.js";
import type { AuditLogRow } from "./schemas/portfolio.schema.js";
import { latestEligibleQuote, listCashLedger, saveQuoteSnapshot, type EligibleQuoteOptions, type SaveQuoteResult, type StoredQuote } from "./portfolio.js";
import { seedInitialPortfolio, type SeedResult } from "./seed.js";
import { commitBarReconciliation, insertMissingBars, lastCloseBefore, latestBarStart, listBars, rewriteBars, saveBars, saveSessionDeals, sessionDeals, type BarReconciliationCommit, type RewriteBarsInput, type SaveBarsInput, type SaveSessionDealsInput, type StoredBars } from "./bars.js";

export type DatabasePing = { status: "up"; latencyMs: number } | { status: "down"; message: string };

/**
 * Fachada opaca do banco: o resto do monorepo nunca vê o TypeORM (ADR-0002).
 * A conexão é aberta sob demanda e reaberta depois de quedas.
 */
export interface Database {
  ping(): Promise<DatabasePing>;
  lastHeartbeatAt(): Promise<Date | null>;
  recordHeartbeat(at?: Date): Promise<void>;
  /** Barras M1 do gráfico (ADR-0011). */
  saveBars(input: SaveBarsInput): Promise<number>;
  latestBarStart(symbol: string, market: MarketSegment): Promise<Date | null>;
  /** Correção explícita e revisada de barras (upsert + remoção numa transação; ticket 43). */
  rewriteBars(input: RewriteBarsInput): Promise<void>;
  /** Conferência pós-pregão: registro (com antes/depois) + regravação numa transação (missão de consolidação, P1). */
  commitBarReconciliation(input: BarReconciliationCommit): Promise<void>;
  /** Só candles ausentes (INSERT puro, transação única com o registro `bars.backfill`); devolve quantos inseriu. */
  insertMissingBars(input: BarReconciliationCommit): Promise<number>;
  listBars(symbol: string, market: MarketSegment, from: Date, to: Date): Promise<StoredBars>;
  lastCloseBefore(symbol: string, market: MarketSegment, before: Date): Promise<string | null>;
  /** Negócios do pregão (ticket 42, `session_deals` do MT5). */
  saveSessionDeals(input: SaveSessionDealsInput): Promise<void>;
  sessionDeals(symbol: string, market: MarketSegment, sessionDate: string): Promise<number | null>;
  /** Estado da leitura do MT5 (ADR-0010). */
  recordRealtimeCollection(run: JobRunRecord): Promise<void>;
  lastRealtimeCollection(): Promise<JobRunRecord | null>;
  /** Execuções com detalhes (bloco 0: `bars.reconcile`, `db.backup`). */
  recordJobRun(jobName: JobName, run: JobRunRecord): Promise<void>;
  lastSucceededJobRun(jobName: JobName): Promise<JobRunRecord | null>;
  /** Livro efetivo (sem os estornados), em ordem de lançamento: a fonte da Posição (DR-02). */
  listTransactions(): Promise<LedgerTransaction[]>;
  /** Ticket 11: grava lançamento/estorno + caixa + auditoria numa transação com a trava do livro. */
  writeLedger<T>(work: (writer: LedgerWriter) => Promise<T>): Promise<T>;
  /** Histórico completo (com os estornados), do mais novo ao mais antigo. */
  listTransactionHistory(page: { limit: number; cursor: string | null }): Promise<TransactionHistoryPage>;
  /** Livro de caixa com os vínculos (lançamento/estorno), em ordem de ocorrência. */
  listCashEntries(): Promise<StoredCashEntry[]>;
  listAuditLogs(limit: number): Promise<AuditLogRow[]>;
  /** Livro de caixa completo, em ordem de ocorrência. */
  listCashLedger(): Promise<CashLedgerEntry[]>;
  saveQuoteSnapshot(quote: NormalizedQuote): Promise<SaveQuoteResult>;
  latestEligibleQuote(symbol: string, market: MarketSegment, options?: EligibleQuoteOptions): Promise<StoredQuote | null>;
  /** Lançamentos iniciais da carteira (DR-02); idempotente. */
  seedInitialPortfolio(): Promise<SeedResult>;
  /** Login single-user (ticket 19): credencial (só hash Argon2id) e sessões por aparelho. */
  getCredential(): Promise<StoredCredential | null>;
  /** Grava a senha e encerra todas as sessões abertas (troca de senha = sair de todos os aparelhos). */
  setPasswordHash(passwordHash: string, now: Date): Promise<void>;
  /** Soma um erro de senha e aplica a espera, de forma atômica. */
  registerLoginFailure(now: Date, lockoutFor: (failures: number) => number): Promise<void>;
  resetLoginFailures(now: Date): Promise<void>;
  createSession(session: NewSession): Promise<void>;
  findActiveSession(tokenHash: string, now: Date): Promise<ActiveSession | null>;
  renewSession(id: string, now: Date, expiresAt: Date): Promise<void>;
  revokeSession(id: string, now: Date): Promise<void>;
  close(): Promise<void>;
}

export interface CreateDatabaseOptions {
  url: string;
  connectTimeoutMs?: number;
}

class TypeOrmDatabase implements Database {
  /** Abertura em andamento: consultas simultâneas esperam a mesma (senão o TypeORM recusa a 2ª: CannotConnectAlreadyConnected). */
  private connecting: Promise<DataSource> | null = null;

  constructor(private readonly dataSource: DataSource) {}

  private async connected(): Promise<DataSource> {
    if (this.dataSource.isInitialized) return this.dataSource;
    // Falhou (banco fora)? `finally` libera para a próxima consulta tentar de novo.
    this.connecting ??= this.dataSource.initialize().finally(() => {
      this.connecting = null;
    });
    return this.connecting;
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

  async saveBars(input: SaveBarsInput): Promise<number> {
    return saveBars(await this.connected(), input);
  }

  async rewriteBars(input: RewriteBarsInput): Promise<void> {
    await rewriteBars(await this.connected(), input);
  }

  async commitBarReconciliation(input: BarReconciliationCommit): Promise<void> {
    await commitBarReconciliation(await this.connected(), input);
  }

  async insertMissingBars(input: BarReconciliationCommit): Promise<number> {
    return insertMissingBars(await this.connected(), input);
  }

  async latestBarStart(symbol: string, market: MarketSegment): Promise<Date | null> {
    return latestBarStart(await this.connected(), symbol, market);
  }

  async lastCloseBefore(symbol: string, market: MarketSegment, before: Date): Promise<string | null> {
    return lastCloseBefore(await this.connected(), symbol, market, before);
  }

  async saveSessionDeals(input: SaveSessionDealsInput): Promise<void> {
    await saveSessionDeals(await this.connected(), input);
  }

  async sessionDeals(symbol: string, market: MarketSegment, sessionDate: string): Promise<number | null> {
    return sessionDeals(await this.connected(), symbol, market, sessionDate);
  }

  async listBars(symbol: string, market: MarketSegment, from: Date, to: Date): Promise<StoredBars> {
    return listBars(await this.connected(), symbol, market, from, to);
  }

  async recordRealtimeCollection(run: JobRunRecord): Promise<void> {
    await recordJobRun(await this.connected(), REALTIME_COLLECTION_JOB, run);
  }

  async lastRealtimeCollection(): Promise<JobRunRecord | null> {
    return lastJobRun(await this.connected(), REALTIME_COLLECTION_JOB);
  }

  async recordJobRun(jobName: JobName, run: JobRunRecord): Promise<void> {
    await recordJobRun(await this.connected(), jobName, run);
  }

  async lastSucceededJobRun(jobName: JobName): Promise<JobRunRecord | null> {
    return lastSucceededJobRun(await this.connected(), jobName);
  }

  async listTransactions(): Promise<LedgerTransaction[]> {
    return listEffectiveTransactions(await this.connected());
  }

  async writeLedger<T>(work: (writer: LedgerWriter) => Promise<T>): Promise<T> {
    return withLedger(await this.connected(), work);
  }

  async listTransactionHistory(page: { limit: number; cursor: string | null }): Promise<TransactionHistoryPage> {
    return listTransactionHistory(await this.connected(), page);
  }

  async listCashEntries(): Promise<StoredCashEntry[]> {
    return listCashEntries(await this.connected());
  }

  async listAuditLogs(limit: number): Promise<AuditLogRow[]> {
    return listAuditLogs(await this.connected(), limit);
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

  async getCredential(): Promise<StoredCredential | null> {
    return getCredential(await this.connected());
  }

  async setPasswordHash(passwordHash: string, now: Date): Promise<void> {
    await setPasswordHash(await this.connected(), passwordHash, now);
  }

  async registerLoginFailure(now: Date, lockoutFor: (failures: number) => number): Promise<void> {
    await registerLoginFailure(await this.connected(), now, lockoutFor);
  }

  async resetLoginFailures(now: Date): Promise<void> {
    await resetLoginFailures(await this.connected(), now);
  }

  async createSession(session: NewSession): Promise<void> {
    await createSession(await this.connected(), session);
  }

  async findActiveSession(tokenHash: string, now: Date): Promise<ActiveSession | null> {
    return findActiveSession(await this.connected(), tokenHash, now);
  }

  async renewSession(id: string, now: Date, expiresAt: Date): Promise<void> {
    await renewSession(await this.connected(), id, now, expiresAt);
  }

  async revokeSession(id: string, now: Date): Promise<void> {
    await revokeSession(await this.connected(), id, now);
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
  await dataSource.query(`TRUNCATE TABLE "job_runs", "audit_logs", "cash_ledger", "transaction_reversals", "transactions", "quote_snapshots", "quote_bars", "session_stats", "app_credential", "auth_sessions"`);
  return new TypeOrmDatabase(dataSource);
}
