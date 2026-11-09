import { apiEnvSchema, loadRootEnvFile, parseEnv } from "@bbdc/config";
import { createDatabase } from "@bbdc/database";
import { buildApp } from "./app.js";

loadRootEnvFile();
const env = parseEnv(apiEnvSchema);
const database = createDatabase({ url: env.DATABASE_URL });
const app = await buildApp({ database, logger: true, allowFakeQuotes: env.ALLOW_FAKE_QUOTES });

const ping = await database.ping();
if (ping.status === "down") {
  // Não esconde a falha: registra claramente e segue no ar para o /health responder 503.
  app.log.error({ check: "database" }, `${ping.message} GET /api/v1/health responderá 503 até o banco voltar.`);
}

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, "encerrando API");
  await app.close();
  await database.close();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

await app.listen({ host: env.API_HOST, port: env.API_PORT });
