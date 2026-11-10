import { EntitySchema } from "typeorm";

/** Credencial única do app (ticket 19): só o hash Argon2id, nunca a senha. Uma linha (id = 1). */
export interface AppCredentialRow {
  id: number;
  passwordHash: string;
  /** Senhas erradas seguidas desde o último acerto (espera progressiva). */
  failedAttempts: number;
  lockedUntil: Date | null;
  updatedAt: Date;
}

export const AppCredentialSchema = new EntitySchema<AppCredentialRow>({
  name: "AppCredential",
  tableName: "app_credential",
  columns: {
    id: { type: "smallint", primary: true },
    passwordHash: { name: "password_hash", type: "text" },
    failedAttempts: { name: "failed_attempts", type: "integer", default: 0 },
    lockedUntil: { name: "locked_until", type: "timestamptz", nullable: true },
    updatedAt: { name: "updated_at", type: "timestamptz" },
  },
});

/** Sessão de um aparelho: o cookie leva o token; o banco guarda só o SHA-256 dele. */
export interface AuthSessionRow {
  id: string;
  tokenHash: string;
  /** Token CSRF da sessão (aleatório, conferido em tempo constante). */
  csrfToken: string;
  createdAt: Date;
  lastSeenAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
}

export const AuthSessionSchema = new EntitySchema<AuthSessionRow>({
  name: "AuthSession",
  tableName: "auth_sessions",
  columns: {
    id: { type: "uuid", primary: true, generated: "uuid" },
    tokenHash: { name: "token_hash", type: "text", unique: true },
    csrfToken: { name: "csrf_token", type: "text" },
    createdAt: { name: "created_at", type: "timestamptz" },
    lastSeenAt: { name: "last_seen_at", type: "timestamptz" },
    expiresAt: { name: "expires_at", type: "timestamptz" },
    revokedAt: { name: "revoked_at", type: "timestamptz", nullable: true },
  },
});
