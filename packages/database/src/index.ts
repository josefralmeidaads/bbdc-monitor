// API pública da infraestrutura de banco. Nada do TypeORM é exportado (ADR-0002).
export { createDatabase, prepareTestDatabase, type CreateDatabaseOptions, type Database, type DatabasePing } from "./database.js";
export type { ActiveSession, NewSession, StoredCredential } from "./auth.js";
export type { BarReconciliationCommit, RewriteBarsInput, SaveBarsInput, SaveSessionDealsInput, StoredBars } from "./bars.js";
export { BAR_BACKFILL_JOB, BAR_CORRECTION_JOB, BAR_RECONCILIATION_JOB, DATABASE_BACKUP_JOB, type JobName, type JobRunDetails, type JobRunRecord } from "./job-runs.js";
export type { EligibleQuoteOptions, SaveQuoteResult, StoredQuote } from "./portfolio.js";
export type { LedgerWriter, NewAuditLog, NewCashMovement, NewTransaction, StoredCashEntry, StoredTransaction, TransactionHistoryPage } from "./ledger.js";
export type { AuditAction, AuditLogRow } from "./schemas/portfolio.schema.js";
export type { SeedResult } from "./seed.js";
export { createBackup, databaseOf, DEFAULT_SCRATCH_DATABASE, dropScratchDatabase, latestBackup, recreateScratchDatabase, restoreBackup, VERIFY_SCRATCH_DATABASE, type BackupManifest, type BackupOptions, type BackupResult, type BackupTarget, type RestoreInto, type RestoreOptions, type RestoreResult } from "./backup/backup.js";
export { resolveBackupDir } from "./backup/backup-files.js";
