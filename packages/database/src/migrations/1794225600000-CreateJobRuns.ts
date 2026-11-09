import type { MigrationInterface, QueryRunner } from "typeorm";

export class CreateJobRuns1794225600000 implements MigrationInterface {
  name = "CreateJobRuns1794225600000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "job_runs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "job_name" text NOT NULL,
        "status" text NOT NULL,
        "started_at" timestamptz NOT NULL,
        "finished_at" timestamptz NULL,
        "error" text NULL,
        CONSTRAINT "pk_job_runs" PRIMARY KEY ("id"),
        CONSTRAINT "ck_job_runs_status" CHECK ("status" IN ('running', 'succeeded', 'failed')),
        CONSTRAINT "ck_job_runs_finished_after_start" CHECK ("finished_at" IS NULL OR "finished_at" >= "started_at")
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_job_runs_job_name_started_at" ON "job_runs" ("job_name", "started_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_job_runs_job_name_started_at"`);
    await queryRunner.query(`DROP TABLE "job_runs"`);
  }
}
