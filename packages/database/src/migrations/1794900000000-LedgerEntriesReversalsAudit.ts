import type { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Ticket 11 (DR-05, DR-06, DR-17): lançamentos manuais, estorno e trilha de auditoria.
 * Só acrescenta: nenhuma linha existente muda. Os livros ficam só de inserção — o próprio banco recusa
 * UPDATE e DELETE em `transactions`, `transaction_reversals`, `cash_ledger` e `audit_logs` (correção = estorno).
 */
export class LedgerEntriesReversalsAudit1794900000000 implements MigrationInterface {
  name = "LedgerEntriesReversalsAudit1794900000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "transactions" DROP CONSTRAINT "ck_transactions_type"`);
    await queryRunner.query(`
      ALTER TABLE "transactions"
        ADD CONSTRAINT "ck_transactions_type" CHECK ("type" IN ('BUY', 'SELL', 'DIVIDEND', 'JCP', 'SPLIT', 'REVERSE_SPLIT', 'BONUS')),
        ADD COLUMN "unit_price" numeric(12,4) NULL,
        ADD COLUMN "fees" numeric(14,2) NULL,
        ADD COLUMN "executed_at" timestamptz NULL,
        ADD COLUMN "request_fingerprint" text NULL,
        ADD CONSTRAINT "ck_transactions_unit_price_positive" CHECK ("unit_price" IS NULL OR "unit_price" > 0),
        ADD CONSTRAINT "ck_transactions_fees_non_negative" CHECK ("fees" IS NULL OR "fees" >= 0)
    `);

    await queryRunner.query(`
      CREATE TABLE "transaction_reversals" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "transaction_id" uuid NOT NULL,
        "reason" text NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_transaction_reversals" PRIMARY KEY ("id"),
        CONSTRAINT "uq_transaction_reversals_transaction" UNIQUE ("transaction_id"),
        CONSTRAINT "fk_transaction_reversals_transaction" FOREIGN KEY ("transaction_id") REFERENCES "transactions" ("id"),
        CONSTRAINT "ck_transaction_reversals_reason_not_blank" CHECK (length(btrim("reason")) > 0)
      )
    `);

    await queryRunner.query(`ALTER TABLE "cash_ledger" DROP CONSTRAINT "ck_cash_ledger_entry_type"`);
    await queryRunner.query(`
      ALTER TABLE "cash_ledger"
        ADD COLUMN "transaction_id" uuid NULL,
        ADD COLUMN "reversal_id" uuid NULL,
        ADD CONSTRAINT "ck_cash_ledger_entry_type" CHECK ("entry_type" IN ('BUDGET_SET', 'OPENING_BALANCE', 'CASH_RECONCILIATION', 'TRANSACTION', 'REVERSAL')),
        ADD CONSTRAINT "fk_cash_ledger_transaction" FOREIGN KEY ("transaction_id") REFERENCES "transactions" ("id"),
        ADD CONSTRAINT "fk_cash_ledger_reversal" FOREIGN KEY ("reversal_id") REFERENCES "transaction_reversals" ("id"),
        ADD CONSTRAINT "uq_cash_ledger_transaction" UNIQUE ("transaction_id"),
        ADD CONSTRAINT "uq_cash_ledger_reversal" UNIQUE ("reversal_id"),
        ADD CONSTRAINT "ck_cash_ledger_link" CHECK (
          ("entry_type" = 'TRANSACTION' AND "transaction_id" IS NOT NULL AND "reversal_id" IS NULL)
          OR ("entry_type" = 'REVERSAL' AND "reversal_id" IS NOT NULL AND "transaction_id" IS NULL)
          OR ("entry_type" NOT IN ('TRANSACTION', 'REVERSAL') AND "transaction_id" IS NULL AND "reversal_id" IS NULL)
        )
    `);

    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "occurred_at" timestamptz NOT NULL DEFAULT now(),
        "actor" text NOT NULL,
        "action" text NOT NULL,
        "entity_type" text NOT NULL,
        "entity_id" uuid NOT NULL,
        "reason" text NULL,
        "before" jsonb NULL,
        "after" jsonb NULL,
        "correlation_id" text NULL,
        CONSTRAINT "pk_audit_logs" PRIMARY KEY ("id"),
        CONSTRAINT "ck_audit_logs_action" CHECK ("action" IN ('TRANSACTION_CREATED', 'TRANSACTION_REVERSED')),
        CONSTRAINT "ck_audit_logs_entity_type" CHECK ("entity_type" IN ('transaction', 'transaction_reversal'))
      )
    `);
    await queryRunner.query(`CREATE INDEX "idx_audit_logs_entity" ON "audit_logs" ("entity_type", "entity_id")`);

    await queryRunner.query(`
      CREATE FUNCTION "forbid_ledger_mutation"() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'ledger is append-only: % on % is not allowed (correction = reversal)', TG_OP, TG_TABLE_NAME
          USING ERRCODE = 'restrict_violation';
      END
      $$
    `);
    for (const table of LEDGER_TABLES) {
      await queryRunner.query(
        `CREATE TRIGGER "trg_${table}_append_only" BEFORE UPDATE OR DELETE ON "${table}" FOR EACH ROW EXECUTE FUNCTION "forbid_ledger_mutation"()`,
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Voltar só é possível com o livro como era antes (só compras sem estorno, caixa sem movimentos de lançamento):
    // senão os CHECKs antigos não fecham. Nunca apagar lançamentos para conseguir voltar — restaure um backup.
    const [blockers] = await queryRunner.query(`
      SELECT (SELECT count(*) FROM "transactions" WHERE "type" <> 'BUY')::int
           + (SELECT count(*) FROM "transaction_reversals")::int
           + (SELECT count(*) FROM "cash_ledger" WHERE "entry_type" IN ('TRANSACTION', 'REVERSAL'))::int AS n
    `) as Array<{ n: number }>;
    if ((blockers?.n ?? 0) > 0) {
      throw new Error(`Revert recusado: há ${blockers?.n} registros do ticket 11 (vendas/proventos/eventos, estornos ou caixa de lançamentos). Restaure um backup em vez de apagar o livro.`);
    }
    for (const table of LEDGER_TABLES) await queryRunner.query(`DROP TRIGGER "trg_${table}_append_only" ON "${table}"`);
    await queryRunner.query(`DROP FUNCTION "forbid_ledger_mutation"()`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
    await queryRunner.query(`
      ALTER TABLE "cash_ledger"
        DROP CONSTRAINT "ck_cash_ledger_link",
        DROP CONSTRAINT "uq_cash_ledger_reversal",
        DROP CONSTRAINT "uq_cash_ledger_transaction",
        DROP CONSTRAINT "fk_cash_ledger_reversal",
        DROP CONSTRAINT "fk_cash_ledger_transaction",
        DROP CONSTRAINT "ck_cash_ledger_entry_type",
        DROP COLUMN "reversal_id",
        DROP COLUMN "transaction_id",
        ADD CONSTRAINT "ck_cash_ledger_entry_type" CHECK ("entry_type" IN ('BUDGET_SET', 'OPENING_BALANCE', 'CASH_RECONCILIATION'))
    `);
    await queryRunner.query(`DROP TABLE "transaction_reversals"`);
    await queryRunner.query(`
      ALTER TABLE "transactions"
        DROP CONSTRAINT "ck_transactions_fees_non_negative",
        DROP CONSTRAINT "ck_transactions_unit_price_positive",
        DROP CONSTRAINT "ck_transactions_type",
        DROP COLUMN "request_fingerprint",
        DROP COLUMN "executed_at",
        DROP COLUMN "fees",
        DROP COLUMN "unit_price",
        ADD CONSTRAINT "ck_transactions_type" CHECK ("type" IN ('BUY'))
    `);
  }
}

const LEDGER_TABLES = ["transactions", "transaction_reversals", "cash_ledger", "audit_logs"] as const;
