import type { MigrationInterface, QueryRunner } from "typeorm";

/** ADR-0011: barras M1 do MT5 para o gráfico de preço. A barra corrente é regravada até fechar. */
export class CreateQuoteBars1794500000000 implements MigrationInterface {
  name = "CreateQuoteBars1794500000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "quote_bars" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "symbol" text NOT NULL,
        "market" text NOT NULL,
        "source" text NOT NULL,
        "bar_start" timestamptz NOT NULL,
        "open" numeric(12,4) NOT NULL,
        "high" numeric(12,4) NOT NULL,
        "low" numeric(12,4) NOT NULL,
        "close" numeric(12,4) NOT NULL,
        "volume" bigint NOT NULL,
        "received_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_quote_bars" PRIMARY KEY ("id"),
        CONSTRAINT "uq_quote_bars_identity" UNIQUE ("symbol", "market", "source", "bar_start"),
        CONSTRAINT "ck_quote_bars_market" CHECK ("market" IN ('LOTE_PADRAO', 'FRACIONARIO')),
        CONSTRAINT "ck_quote_bars_source" CHECK ("source" IN ('MT5')),
        CONSTRAINT "ck_quote_bars_prices_positive" CHECK ("open" > 0 AND "high" > 0 AND "low" > 0 AND "close" > 0),
        CONSTRAINT "ck_quote_bars_range" CHECK ("low" <= "open" AND "low" <= "close" AND "high" >= "open" AND "high" >= "close"),
        CONSTRAINT "ck_quote_bars_volume_non_negative" CHECK ("volume" >= 0)
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "quote_bars"`);
  }
}
