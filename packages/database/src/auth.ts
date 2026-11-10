import { IsNull, MoreThan, type DataSource } from "typeorm";
import { AppCredentialSchema, AuthSessionSchema, type AppCredentialRow, type AuthSessionRow } from "./schemas/auth.schema.js";

const SINGLE_USER_ID = 1;

export interface StoredCredential {
  passwordHash: string;
  failedAttempts: number;
  lockedUntil: Date | null;
}

export interface ActiveSession {
  id: string;
  csrfToken: string;
  lastSeenAt: Date;
  expiresAt: Date;
}

export interface NewSession {
  tokenHash: string;
  csrfToken: string;
  now: Date;
  expiresAt: Date;
}

export async function getCredential(dataSource: DataSource): Promise<StoredCredential | null> {
  const row = await dataSource.getRepository<AppCredentialRow>(AppCredentialSchema).findOneBy({ id: SINGLE_USER_ID });
  return row ? { passwordHash: row.passwordHash, failedAttempts: row.failedAttempts, lockedUntil: row.lockedUntil } : null;
}

/** Grava a senha (hash) e, na mesma transação, encerra todas as sessões e zera a espera. */
export async function setPasswordHash(dataSource: DataSource, passwordHash: string, now: Date): Promise<void> {
  if (!passwordHash.startsWith("$argon2id$")) throw new Error("Só aceita hash Argon2id.");
  await dataSource.transaction(async (manager) => {
    await manager.getRepository<AppCredentialRow>(AppCredentialSchema).save({ id: SINGLE_USER_ID, passwordHash, failedAttempts: 0, lockedUntil: null, updatedAt: now });
    await manager.getRepository<AuthSessionRow>(AuthSessionSchema).update({ revokedAt: IsNull() }, { revokedAt: now });
  });
}

/**
 * Soma um erro e aplica a espera numa transação com a linha travada (`FOR UPDATE`): tentativas em paralelo
 * contam todas (revisão de segurança do ticket 19). `lockoutFor(erros)` devolve a espera em ms.
 */
export async function registerLoginFailure(dataSource: DataSource, now: Date, lockoutFor: (failures: number) => number): Promise<void> {
  await dataSource.transaction(async (manager) => {
    const rows = await manager.query<Array<{ failed_attempts: number }>>(`SELECT "failed_attempts" FROM "app_credential" WHERE "id" = $1 FOR UPDATE`, [SINGLE_USER_ID]);
    if (!rows[0]) return;
    const failedAttempts = rows[0].failed_attempts + 1;
    const wait = lockoutFor(failedAttempts);
    const lockedUntil = wait ? new Date(now.getTime() + wait) : null;
    await manager.getRepository<AppCredentialRow>(AppCredentialSchema).update({ id: SINGLE_USER_ID }, { failedAttempts, lockedUntil, updatedAt: now });
  });
}

export async function resetLoginFailures(dataSource: DataSource, now: Date): Promise<void> {
  await dataSource.getRepository<AppCredentialRow>(AppCredentialSchema).update({ id: SINGLE_USER_ID }, { failedAttempts: 0, lockedUntil: null, updatedAt: now });
}

export async function createSession(dataSource: DataSource, { tokenHash, csrfToken, now, expiresAt }: NewSession): Promise<void> {
  await dataSource.getRepository<AuthSessionRow>(AuthSessionSchema).insert({ tokenHash, csrfToken, createdAt: now, lastSeenAt: now, expiresAt, revokedAt: null });
}

/** Sessão válida agora: existe, não foi encerrada e não expirou. */
export async function findActiveSession(dataSource: DataSource, tokenHash: string, now: Date): Promise<ActiveSession | null> {
  const row = await dataSource.getRepository<AuthSessionRow>(AuthSessionSchema).findOneBy({ tokenHash, revokedAt: IsNull(), expiresAt: MoreThan(now) });
  return row ? { id: row.id, csrfToken: row.csrfToken, lastSeenAt: row.lastSeenAt, expiresAt: row.expiresAt } : null;
}

export async function renewSession(dataSource: DataSource, id: string, now: Date, expiresAt: Date): Promise<void> {
  await dataSource.getRepository<AuthSessionRow>(AuthSessionSchema).update({ id }, { lastSeenAt: now, expiresAt });
}

export async function revokeSession(dataSource: DataSource, id: string, now: Date): Promise<void> {
  await dataSource.getRepository<AuthSessionRow>(AuthSessionSchema).update({ id, revokedAt: IsNull() }, { revokedAt: now });
}
