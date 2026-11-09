import type { MigrationInterface, QueryRunner } from "typeorm";

/** ADR-0010: cotações do MetaTrader 5 da corretora do investidor (fonte `MT5`). */
export class AddMt5QuoteSource1794400000000 implements MigrationInterface {
  name = "AddMt5QuoteSource1794400000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "quote_snapshots" DROP CONSTRAINT "ck_quote_snapshots_source"`);
    await queryRunner.query(
      `ALTER TABLE "quote_snapshots" ADD CONSTRAINT "ck_quote_snapshots_source" CHECK ("source" IN ('FAKE', 'BRAPI', 'B3_COTAHIST', 'MANUAL', 'MT5'))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Reverter com snapshots MT5 gravados falharia no CHECK: a remoção desses dados é decisão humana, nunca automática.
    await queryRunner.query(`ALTER TABLE "quote_snapshots" DROP CONSTRAINT "ck_quote_snapshots_source"`);
    await queryRunner.query(
      `ALTER TABLE "quote_snapshots" ADD CONSTRAINT "ck_quote_snapshots_source" CHECK ("source" IN ('FAKE', 'BRAPI', 'B3_COTAHIST', 'MANUAL'))`,
    );
  }
}
