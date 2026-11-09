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
