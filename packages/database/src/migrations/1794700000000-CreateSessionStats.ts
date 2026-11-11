import type { MigrationInterface, QueryRunner } from "typeorm";

/** Ticket 42: negócios do pregão por ativo (`session_deals` do MT5), a “Qtd. Negociada” da corretora. Um por pregão. */
export class CreateSessionStats1794700000000 implements MigrationInterface {
  name = "CreateSessionStats1794700000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "session_stats" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "symbol" text NOT NULL,
        "market" text NOT NULL,
        "source" text NOT NULL,
        "session_date" date NOT NULL,
        "deals" integer NOT NULL,
        "received_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_session_stats" PRIMARY KEY ("id"),
        CONSTRAINT "uq_session_stats_identity" UNIQUE ("symbol", "market", "source", "session_date"),
        CONSTRAINT "ck_session_stats_market" CHECK ("market" IN ('LOTE_PADRAO', 'FRACIONARIO')),
        CONSTRAINT "ck_session_stats_source" CHECK ("source" IN ('MT5')),
        CONSTRAINT "ck_session_stats_deals_non_negative" CHECK ("deals" >= 0)
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "session_stats"`);
  }
}
