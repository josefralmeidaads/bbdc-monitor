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

/** Coleta de cotações da brapi (ticket 09): uma linha por tentativa ou por motivo de não coletar. */
export const QUOTE_COLLECTION_JOB = "quotes.brapi";
/** Leitura do MT5 (ADR-0010): uma linha por mudança de estado (conectou/caiu), nunca a cada 5 s. */
export const REALTIME_COLLECTION_JOB = "quotes.mt5";

export interface JobRunRecord {
  status: "succeeded" | "failed";
  startedAt: Date;
  finishedAt: Date;
  /** Mensagem em pt-BR para o investidor; nunca contém token, URL com segredo ou payload. */
  error: string | null;
}

export async function recordJobRun(dataSource: DataSource, jobName: string, run: JobRunRecord): Promise<void> {
  await dataSource.getRepository<JobRunRow>(JobRunSchema).insert({ jobName, ...run });
}

export async function lastJobRun(dataSource: DataSource, jobName: string): Promise<JobRunRecord | null> {
  const row = await dataSource.getRepository<JobRunRow>(JobRunSchema).findOne({
    where: { jobName },
    order: { startedAt: "DESC" },
  });
  if (!row || row.status === "running" || !row.finishedAt) return null;
  return { status: row.status, startedAt: row.startedAt, finishedAt: row.finishedAt, error: row.error };
}
