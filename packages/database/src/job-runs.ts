import type { DataSource } from "typeorm";
import { JobRunSchema, type JobRunRow } from "./schemas/job-run.schema.js";

export const WORKER_HEARTBEAT_JOB = "worker.heartbeat";

export async function recordHeartbeat(dataSource: DataSource, at: Date = new Date()): Promise<void> {
  await dataSource.getRepository<JobRunRow>(JobRunSchema).insert({
    jobName: WORKER_HEARTBEAT_JOB,
    status: "succeeded",
    startedAt: at,
    finishedAt: at,
    error: null,
  });
}

export async function lastHeartbeatAt(dataSource: DataSource): Promise<Date | null> {
  const row = await dataSource.getRepository<JobRunRow>(JobRunSchema).findOne({
    where: { jobName: WORKER_HEARTBEAT_JOB, status: "succeeded" },
    order: { startedAt: "DESC" },
    select: { startedAt: true },
  });
  return row?.startedAt ?? null;
}

/** Leitura do MT5 (ADR-0010): uma linha por mudança de estado (conectou/caiu), nunca a cada leitura (2 s). */
export const REALTIME_COLLECTION_JOB = "quotes.mt5";

export interface JobRunRecord {
  status: "succeeded" | "failed";
  startedAt: Date;
  finishedAt: Date;
  /** Mensagem em pt-BR para o investidor; nunca contém token, URL com segredo ou payload. */
  error: string | null;
  /** Resumo estruturado (contagens, datas, nomes de arquivo); nunca dados da conta, tokens ou caminhos com segredo. */
  details?: JobRunDetails | null;
}

export type JobRunDetails = Record<string, unknown>;

/** Conferência pós-pregão das barras M1 (bloco 0): uma linha por pregão conferido ou falha. */
export const BAR_RECONCILIATION_JOB = "bars.reconcile";
/** Backup local do banco (ticket 29): uma linha por backup feito (e conferido) ou falha. */
export const DATABASE_BACKUP_JOB = "db.backup";
/** Correção explícita e revisada de barras (ticket 43: `pnpm bars:fold-auction --aplicar`), com o que mudou. */
export const BAR_CORRECTION_JOB = "bars.correction";
/** Recuperação histórica de candles ausentes (`pnpm bars:backfill --aplicar`): só inserção, nunca regravação. */
export const BAR_BACKFILL_JOB = "bars.backfill";
export type JobName = typeof REALTIME_COLLECTION_JOB | typeof BAR_RECONCILIATION_JOB | typeof DATABASE_BACKUP_JOB | typeof BAR_CORRECTION_JOB | typeof BAR_BACKFILL_JOB;

export async function recordJobRun(dataSource: DataSource, jobName: JobName, run: JobRunRecord): Promise<void> {
  const repository = dataSource.getRepository<JobRunRow>(JobRunSchema);
  const row: Omit<JobRunRow, "id"> = { jobName, ...run, details: run.details ?? null };
  // O TypeORM tipa `jsonb` (`Record<string, unknown>`) como entidade parcial; o valor vai como JSON (teste de integração).
  await repository.insert(row as Parameters<typeof repository.insert>[0]);
}

function toRecord(row: JobRunRow | null): JobRunRecord | null {
  if (!row || row.status === "running" || !row.finishedAt) return null;
  return { status: row.status, startedAt: row.startedAt, finishedAt: row.finishedAt, error: row.error, details: row.details };
}

export async function lastJobRun(dataSource: DataSource, jobName: JobName): Promise<JobRunRecord | null> {
  return toRecord(await dataSource.getRepository<JobRunRow>(JobRunSchema).findOne({ where: { jobName }, order: { startedAt: "DESC" } }));
}

/** Última execução bem-sucedida do job (ex.: pregão já conferido, backup do dia já feito). */
export async function lastSucceededJobRun(dataSource: DataSource, jobName: JobName): Promise<JobRunRecord | null> {
  return toRecord(await dataSource.getRepository<JobRunRow>(JobRunSchema).findOne({ where: { jobName, status: "succeeded" }, order: { startedAt: "DESC" } }));
}
