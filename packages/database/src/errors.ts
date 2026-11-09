/**
 * Converte erros de conexão do driver `pg` numa frase curta em pt-BR, sem host, usuário, senha ou URL.
 * Usada em logs e no health (que é público para o app).
 */
export function describeDatabaseError(error: unknown): string {
  const code = typeof error === "object" && error !== null && "code" in error ? String(error.code) : "";
  switch (code) {
    case "ECONNREFUSED":
      return "PostgreSQL recusou a conexão (o container está parado?). Rode `pnpm db:up`.";
    case "ETIMEDOUT":
      return "Tempo esgotado ao conectar no PostgreSQL. Rode `pnpm db:up` e confira a porta.";
    case "ENOTFOUND":
      return "Host do PostgreSQL não encontrado. Confira DATABASE_URL no .env.";
    case "28P01":
      return "Usuário ou senha do PostgreSQL inválidos. Confira o .env.";
    case "3D000":
      return "Banco de dados não existe. Confira POSTGRES_DB/DATABASE_URL no .env.";
    default:
      if (error instanceof Error && /timeout/i.test(error.message)) {
        return "Tempo esgotado ao conectar no PostgreSQL. Rode `pnpm db:up` e confira a porta.";
      }
      return "PostgreSQL indisponível. Rode `pnpm db:up` e confira o .env.";
  }
}
