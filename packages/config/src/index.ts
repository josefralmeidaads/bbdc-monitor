import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { z } from "zod";

/**
 * Carrega o `.env` da raiz do monorepo com o carregador nativo do Node (sem dotenv)
 * e valida/tipa as variáveis com Zod. Variáveis já definidas no ambiente têm prioridade.
 */
export function loadRootEnvFile(startDir: string = process.cwd()): string | undefined {
  const root = findRepoRoot(startDir);
  if (!root) return undefined;
  const candidate = join(root, ".env");
  if (!existsSync(candidate)) return undefined;
  process.loadEnvFile(candidate);
  return candidate;
}

/** Raiz do monorepo (pasta com `pnpm-workspace.yaml`) subindo a partir de `startDir`, ou `undefined`. */
export function findRepoRoot(startDir: string = process.cwd()): string | undefined {
  let dir = resolve(startDir);
  for (;;) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

const postgresUrl = z
  .url({ protocol: /^postgres(ql)?$/, error: "precisa ser uma URL postgres://usuario:senha@host:porta/banco" });

export const databaseEnvSchema = z.object({
  DATABASE_URL: postgresUrl,
});

export const testDatabaseEnvSchema = z.object({
  TEST_DATABASE_URL: postgresUrl.refine((url) => /\/bbdc_test(\?|$)/.test(url), {
    error: "precisa apontar para o banco descartável bbdc_test",
  }),
});

/**
 * Endereço da API (também usado pelo proxy do Vite). Porta 3341 (bloco 3340–3349 do BBDC, junto da ponte MT5):
 * a 3333 é do ZELO_SECURITY_IA, cujo Funnel (internet) manda `/publico` para ela (decisão do investidor, 10/11/2026).
 */
export const apiAddressEnvSchema = z.object({
  API_HOST: z.string().min(1).default("127.0.0.1"),
  API_PORT: z.coerce.number().int().min(1).max(65535).default(3341),
});

export const apiEnvSchema = databaseEnvSchema.extend({
  ...apiAddressEnvSchema.shape,
  /** Só dev/teste: deixa a fonte FAKE (`pnpm quote:fake`) marcar a posição. Padrão: desligado. */
  ALLOW_FAKE_QUOTES: z.stringbool().default(false),
});

const emptyAsUnset = (value: unknown) => (value === "" ? undefined : value);

/**
 * Backup local do PostgreSQL (ticket 29, bloco 0). `BACKUP_DIR` vazio = `../BBDC_BACKUPS` (irmã do repositório;
 * dentro do repositório é recusado). O `pg_dump` roda dentro do contêiner pelo socket local: nenhuma senha na linha de comando.
 */
export const backupEnvSchema = databaseEnvSchema.extend({
  BACKUP_DIR: z.preprocess(emptyAsUnset, z.string().optional()),
  BACKUP_KEEP: z.preprocess(emptyAsUnset, z.coerce.number().int().min(1).max(365).default(14)),
  POSTGRES_CONTAINER: z.preprocess(emptyAsUnset, z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_.-]*$/, "nome de contêiner Docker").default("bbdc-monitor-postgres-1")),
});

export const workerEnvSchema = backupEnvSchema.extend({
  WORKER_HEARTBEAT_SECONDS: z.coerce.number().int().min(5).max(3600).default(60),
  /** ADR-0010: leitura do MetaTrader 5 (ponte `apps/mt5-bridge`) a cada 2 s no pregão (5 s até 10/11/2026). Fonte padrão desde 10/11/2026. */
  MT5_ENABLED: z.preprocess(emptyAsUnset, z.stringbool().default(true)),
  /** A ponte nunca sai da máquina: só 127.0.0.1. */
  MT5_BRIDGE_URL: z
    .url({ protocol: /^http$/, hostname: /^127\.0\.0\.1$/, error: "precisa ser http://127.0.0.1:<porta> (a ponte MT5 é só local)" })
    .default("http://127.0.0.1:3340"),
  /** Fuso do servidor da corretora no MT5 (Brasília = −3); conferido na primeira ligação (ADR-0010). */
  MT5_SERVER_UTC_OFFSET_HOURS: z.coerce.number().int().min(-12).max(14).default(-3),
});

/** Permissions-Policy mínima, igual na API e na página (spec 080; o helmet não cobre este cabeçalho). */
export const PERMISSIONS_POLICY = "camera=(), microphone=(), geolocation=()";

export type DatabaseEnv = z.infer<typeof databaseEnvSchema>;
export type TestDatabaseEnv = z.infer<typeof testDatabaseEnvSchema>;
export type ApiAddressEnv = z.infer<typeof apiAddressEnvSchema>;
export type ApiEnv = z.infer<typeof apiEnvSchema>;
export type WorkerEnv = z.infer<typeof workerEnvSchema>;
export type BackupEnv = z.infer<typeof backupEnvSchema>;

export class InvalidEnvError extends Error {
  constructor(public readonly issues: string[]) {
    super(`Variáveis de ambiente inválidas:\n${issues.map((i) => `  - ${i}`).join("\n")}\nConfira o .env (modelo em .env.example).`);
    this.name = "InvalidEnvError";
  }
}

/** Valida `source` contra o schema; nunca inclui valores (podem ser segredos) na mensagem de erro. */
export function parseEnv<S extends z.ZodType>(schema: S, source: NodeJS.ProcessEnv = process.env): z.infer<S> {
  const result = schema.safeParse(source);
  if (!result.success) {
    throw new InvalidEnvError(result.error.issues.map((issue) => `${issue.path.join(".") || "(raiz)"}: ${issue.message}`));
  }
  return result.data;
}
