// Checagens rápidas antes do `pnpm dev`. Avisa alto sobre o banco, mas não impede a subida:
// com o PostgreSQL fora, a API sobe e o /health responde 503 (comportamento esperado do ticket 04).
import { existsSync } from "node:fs";
import { connect } from "node:net";

const [major, minor] = process.versions.node.split(".").map(Number);
if (major < 22 || (major === 22 && minor < 13)) {
  console.error(`✖ Node ${process.versions.node} detectado; o projeto exige Node >= 22.13 (veja .nvmrc).`);
  process.exit(1);
}

if (!existsSync(".env")) {
  console.error("✖ Arquivo .env não encontrado. Copie .env.example para .env e ajuste a senha local.");
  process.exit(1);
}
process.loadEnvFile(".env");

let url;
try {
  url = new URL(process.env.DATABASE_URL ?? "");
} catch {
  console.error("✖ DATABASE_URL ausente ou inválida no .env.");
  process.exit(1);
}

const host = url.hostname;
const port = Number(url.port || 5432);
const reachable = await new Promise((resolve) => {
  const socket = connect({ host, port, timeout: 1500 });
  socket.once("connect", () => { socket.destroy(); resolve(true); });
  socket.once("timeout", () => { socket.destroy(); resolve(false); });
  socket.once("error", () => resolve(false));
});

if (reachable) {
  console.log(`✔ PostgreSQL respondendo em ${host}:${port}.`);
} else {
  console.warn(`\n⚠ PostgreSQL indisponível em ${host}:${port}. Rode \`pnpm db:up\` (Docker Desktop precisa estar aberto).`);
  console.warn("  Subindo web, API e worker mesmo assim: o /health vai responder 503 até o banco voltar.\n");
}
