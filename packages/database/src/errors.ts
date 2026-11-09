const MESSAGES = {
  refused: "PostgreSQL recusou a conexão (o container está parado?). Rode `pnpm db:up`.",
  timeout: "Tempo esgotado ao conectar no PostgreSQL. Rode `pnpm db:up` e confira a porta.",
  notFound: "Host do PostgreSQL não encontrado. Confira DATABASE_URL no .env.",
  auth: "Usuário ou senha do PostgreSQL inválidos. Confira o .env.",
  noDatabase: "Banco de dados não existe. Confira POSTGRES_DB/DATABASE_URL no .env.",
  generic: "PostgreSQL indisponível. Rode `pnpm db:up` e confira o .env.",
} as const;

const BY_CODE: Record<string, string> = {
  ECONNREFUSED: MESSAGES.refused,
  ETIMEDOUT: MESSAGES.timeout,
  ENOTFOUND: MESSAGES.notFound,
  "28P01": MESSAGES.auth,
  "3D000": MESSAGES.noDatabase,
};

/**
 * Converte erros de conexão do driver `pg` numa frase curta em pt-BR, sem host, usuário, senha ou URL.
 * Usada em logs e no health (que é público para o app).
 */
export function describeDatabaseError(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  const known = BY_CODE[code];
  if (known) return known;
  if (error instanceof Error && /timeout/i.test(error.message)) return MESSAGES.timeout;
  return MESSAGES.generic;
}
