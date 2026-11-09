import { loadRootEnvFile, parseEnv, workerEnvSchema } from "@bbdc/config";
import { createDataSource, describeDatabaseError, recordHeartbeat } from "@bbdc/database";

/**
 * Worker do MVP (ticket 04): só registra um heartbeat em `job_runs`, provando o caminho
 * worker → PostgreSQL → /health. Coletas e avaliações chegam nos tickets 09/10/15.
 */
loadRootEnvFile();
const env = parseEnv(workerEnvSchema);
const dataSource = createDataSource({ url: env.DATABASE_URL });
const intervalMs = env.WORKER_HEARTBEAT_SECONDS * 1000;
let lastErrorMessage: string | null = null;

async function tick(): Promise<void> {
  try {
    if (!dataSource.isInitialized) await dataSource.initialize();
    await recordHeartbeat(dataSource);
    if (lastErrorMessage) console.log("✔ worker: conexão com o PostgreSQL restabelecida.");
    lastErrorMessage = null;
  } catch (error) {
    const message = describeDatabaseError(error);
    if (message !== lastErrorMessage) console.error(`✖ worker: ${message} Nova tentativa em ${env.WORKER_HEARTBEAT_SECONDS}s.`);
    lastErrorMessage = message;
  }
}

await tick();
const timer = setInterval(() => void tick(), intervalMs);
console.log(`worker no ar · heartbeat a cada ${env.WORKER_HEARTBEAT_SECONDS}s`);

const shutdown = async (): Promise<void> => {
  clearInterval(timer);
  if (dataSource.isInitialized) await dataSource.destroy();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
