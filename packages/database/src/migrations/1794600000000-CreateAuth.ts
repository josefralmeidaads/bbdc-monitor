import type { MigrationInterface, QueryRunner } from "typeorm";

/** Ticket 19: login single-user. Senha só como hash Argon2id; sessões com o SHA-256 do token. */
export class CreateAuth1794600000000 implements MigrationInterface {
  name = "CreateAuth1794600000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "app_credential" (
        "id" smallint NOT NULL,
        "password_hash" text NOT NULL,
        "failed_attempts" integer NOT NULL DEFAULT 0,
        "locked_until" timestamptz,
        "updated_at" timestamptz NOT NULL,
        CONSTRAINT "pk_app_credential" PRIMARY KEY ("id"),
        CONSTRAINT "ck_app_credential_single_user" CHECK ("id" = 1),
        CONSTRAINT "ck_app_credential_argon2id" CHECK ("password_hash" LIKE '$argon2id$%'),
        CONSTRAINT "ck_app_credential_failures" CHECK ("failed_attempts" >= 0)
      )
    `);
    await queryRunner.query(`
      CREATE TABLE "auth_sessions" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "token_hash" text NOT NULL,
        "csrf_token" text NOT NULL,
        "created_at" timestamptz NOT NULL,
        "last_seen_at" timestamptz NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "revoked_at" timestamptz,
        CONSTRAINT "pk_auth_sessions" PRIMARY KEY ("id"),
        CONSTRAINT "uq_auth_sessions_token_hash" UNIQUE ("token_hash"),
        CONSTRAINT "ck_auth_sessions_expiry" CHECK ("expires_at" > "created_at")
      )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "auth_sessions"`);
    await queryRunner.query(`DROP TABLE "app_credential"`);
  }
}
