import { EntitySchema } from "typeorm";

/** Registro de execução de jobs (heartbeat do worker, coletas, avaliações). Infraestrutura pura. */
export interface JobRunRow {
  id: string;
  jobName: string;
  status: "running" | "succeeded" | "failed";
  startedAt: Date;
  finishedAt: Date | null;
  error: string | null;
  details: Record<string, unknown> | null;
}

export const JobRunSchema = new EntitySchema<JobRunRow>({
  name: "JobRun",
  tableName: "job_runs",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    jobName: { name: "job_name", type: "text" },
    status: { type: "text" },
    startedAt: { name: "started_at", type: "timestamptz" },
    finishedAt: { name: "finished_at", type: "timestamptz", nullable: true },
    error: { type: "text", nullable: true },
    details: { type: "jsonb", nullable: true },
  },
  indices: [{ name: "idx_job_runs_job_name_started_at", columns: ["jobName", "startedAt"] }],
});
