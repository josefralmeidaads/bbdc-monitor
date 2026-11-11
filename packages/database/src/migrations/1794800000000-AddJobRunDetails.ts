import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Bloco 0: resumo estruturado por execução (conferência das barras: minutos MT5 × banco; backup: arquivo e contagens).
 * Coluna nula: linhas antigas (heartbeat, MT5) seguem válidas; código anterior continua lendo a tabela.
 */
export class AddJobRunDetails1794800000000 implements MigrationInterface {
  name = "AddJobRunDetails1794800000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "job_runs" ADD COLUMN "details" jsonb NULL`);
    await queryRunner.query(`ALTER TABLE "job_runs" ADD CONSTRAINT "ck_job_runs_details_object" CHECK ("details" IS NULL OR jsonb_typeof("details") = 'object')`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "job_runs" DROP CONSTRAINT "ck_job_runs_details_object"`);
    await queryRunner.query(`ALTER TABLE "job_runs" DROP COLUMN "details"`);
  }
}
