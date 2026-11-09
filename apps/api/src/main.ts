import { apiEnvSchema, loadRootEnvFile, parseEnv } from "@bbdc/config";
import { createDataSource, describeDatabaseError } from "@bbdc/database";
import { buildApp } from "./app.js";

loadRootEnvFile();
const env = parseEnv(apiEnvSchema);
const dataSource = createDataSource({ url: env.DATABASE_URL });

try {
  await dataSource.initialize();
} catch (error) {
  // Não esconde a falha: avisa claramente e segue no ar para o /health responder 503.
  console.error(`\n✖ API: ${describeDatabaseError(error)}\n  GET /api/v1/health responderá 503 até o banco voltar.\n`);
}

const app = await buildApp({ dataSource, logger: true });

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, "encerrando API");
  await app.close();
  if (dataSource.isInitialized) await dataSource.destroy();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

await app.listen({ host: env.API_HOST, port: env.API_PORT });
