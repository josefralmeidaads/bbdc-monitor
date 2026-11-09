import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Livros da carteira (DR-02) e snapshots de cotação (spec 040, ADR-0006).
 * Dinheiro em NUMERIC (nunca float). Lançamentos são imutáveis: correção = estorno (ticket 11).
 */
export class CreatePortfolioLedgers1794312000000 implements MigrationInterface {
  name = "CreatePortfolioLedgers1794312000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "transactions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "type" text NOT NULL,
        "symbol" text NOT NULL,
        "market" text NOT NULL,
        "execution_symbol" text NOT NULL,
        "quantity" integer NOT NULL,
        "total_amount" numeric(14,2) NOT NULL,
        "trade_date" date NULL,
        "note" text NULL,
        "idempotency_key" text NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_transactions" PRIMARY KEY ("id"),
        CONSTRAINT "uq_transactions_idempotency_key" UNIQUE ("idempotency_key"),
        CONSTRAINT "ck_transactions_type" CHECK ("type" IN ('BUY')),
        CONSTRAINT "ck_transactions_market" CHECK ("market" IN ('LOTE_PADRAO', 'FRACIONARIO')),
        CONSTRAINT "ck_transactions_quantity_positive" CHECK ("quantity" > 0),
        CONSTRAINT "ck_transactions_total_amount_non_negative" CHECK ("total_amount" >= 0)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "cash_ledger" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "entry_type" text NOT NULL,
        "amount" numeric(14,2) NOT NULL,
        "reason" text NOT NULL,
        "occurred_at" timestamptz NOT NULL,
        "idempotency_key" text NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_cash_ledger" PRIMARY KEY ("id"),
        CONSTRAINT "uq_cash_ledger_idempotency_key" UNIQUE ("idempotency_key"),
        CONSTRAINT "ck_cash_ledger_entry_type" CHECK ("entry_type" IN ('BUDGET_SET', 'OPENING_BALANCE', 'CASH_RECONCILIATION')),
        CONSTRAINT "ck_cash_ledger_reason_not_blank" CHECK (length(btrim("reason")) > 0)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "quote_snapshots" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "symbol" text NOT NULL,
        "market" text NOT NULL,
        "source" text NOT NULL,
        "source_plan" text NULL,
        "declared_delay_seconds" integer NULL,
        "terms_url" text NULL,
        "price" numeric(12,4) NOT NULL,
        "previous_close" numeric(12,4) NULL,
        "price_type" text NOT NULL,
        "market_timestamp" timestamptz NULL,
        "timestamp_semantics" text NOT NULL,
        "received_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_quote_snapshots" PRIMARY KEY ("id"),
        CONSTRAINT "uq_quote_snapshots_identity" UNIQUE ("symbol", "market", "source", "market_timestamp"),
        CONSTRAINT "ck_quote_snapshots_market" CHECK ("market" IN ('LOTE_PADRAO', 'FRACIONARIO')),
        CONSTRAINT "ck_quote_snapshots_source" CHECK ("source" IN ('FAKE', 'BRAPI', 'B3_COTAHIST', 'MANUAL')),
        CONSTRAINT "ck_quote_snapshots_price_positive" CHECK ("price" > 0),
        CONSTRAINT "ck_quote_snapshots_previous_close_positive" CHECK ("previous_close" IS NULL OR "previous_close" > 0),
        CONSTRAINT "ck_quote_snapshots_price_type" CHECK ("price_type" IN ('LAST_TRADE', 'CLOSE')),
        CONSTRAINT "ck_quote_snapshots_timestamp_semantics" CHECK ("timestamp_semantics" IN ('UNKNOWN', 'LAST_TRADE', 'SESSION_CLOSE')),
        CONSTRAINT "ck_quote_snapshots_declared_delay_non_negative" CHECK ("declared_delay_seconds" IS NULL OR "declared_delay_seconds" >= 0)
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "idx_quote_snapshots_eligible" ON "quote_snapshots" ("symbol", "market", "market_timestamp" DESC) WHERE "market_timestamp" IS NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "idx_quote_snapshots_eligible"`);
    await queryRunner.query(`DROP TABLE "quote_snapshots"`);
    await queryRunner.query(`DROP TABLE "cash_ledger"`);
    await queryRunner.query(`DROP TABLE "transactions"`);
  }
}
