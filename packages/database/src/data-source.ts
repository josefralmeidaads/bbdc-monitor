import { DataSource } from "typeorm";
import { CreateJobRuns1794225600000 } from "./migrations/1794225600000-CreateJobRuns.js";
import { AddJobRunDetails1794800000000 } from "./migrations/1794800000000-AddJobRunDetails.js";
import { LedgerEntriesReversalsAudit1794900000000 } from "./migrations/1794900000000-LedgerEntriesReversalsAudit.js";
import { CreatePortfolioLedgers1794312000000 } from "./migrations/1794312000000-CreatePortfolioLedgers.js";
import { AddMt5QuoteSource1794400000000 } from "./migrations/1794400000000-AddMt5QuoteSource.js";
import { CreateQuoteBars1794500000000 } from "./migrations/1794500000000-CreateQuoteBars.js";
import { CreateSessionStats1794700000000 } from "./migrations/1794700000000-CreateSessionStats.js";
import { CreateAuth1794600000000 } from "./migrations/1794600000000-CreateAuth.js";
import { AppCredentialSchema, AuthSessionSchema } from "./schemas/auth.schema.js";
import { QuoteBarSchema, SessionStatsSchema } from "./bars.js";
import { JobRunSchema } from "./schemas/job-run.schema.js";
import { AuditLogSchema, CashLedgerSchema, QuoteSnapshotSchema, TransactionReversalSchema, TransactionSchema } from "./schemas/portfolio.schema.js";

export interface CreateDataSourceOptions {
  url: string;
  /** Tempo máximo para abrir conexão; mantém o health rápido quando o banco está fora. */
  connectTimeoutMs?: number;
}

/** DataSource único do projeto (ADR-0002): PostgreSQL, sem synchronize, migrations explícitas. */
export function createDataSource({ url, connectTimeoutMs = 2000 }: CreateDataSourceOptions): DataSource {
  return new DataSource({
    type: "postgres",
    url,
    synchronize: false,
    migrationsRun: false,
    logging: ["error"],
    entities: [JobRunSchema, TransactionSchema, TransactionReversalSchema, CashLedgerSchema, AuditLogSchema, QuoteSnapshotSchema, QuoteBarSchema, SessionStatsSchema, AppCredentialSchema, AuthSessionSchema],
    migrations: [CreateJobRuns1794225600000, CreatePortfolioLedgers1794312000000, AddMt5QuoteSource1794400000000, CreateQuoteBars1794500000000, CreateAuth1794600000000, CreateSessionStats1794700000000, AddJobRunDetails1794800000000, LedgerEntriesReversalsAudit1794900000000],
    migrationsTableName: "typeorm_migrations",
    extra: { connectionTimeoutMillis: connectTimeoutMs, max: 5 },
  });
}
