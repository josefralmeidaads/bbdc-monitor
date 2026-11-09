import { loadRootEnvFile, parseEnv, workerEnvSchema } from "@bbdc/config";
import { createDatabase } from "@bbdc/database";
import { pino } from "pino";

/**
 * Worker do MVP (ticket 04): só registra um heartbeat em `job_runs`, provando o caminho
 * worker → PostgreSQL → /health. Coletas e avaliações chegam nos tickets 09/10/15.
 */
loadRootEnvFile();
const env = parseEnv(workerEnvSchema);
const log = pino({ name: "worker" });
const database = createDatabase({ url: env.DATABASE_URL });
let lastProblem: string | null = null;

async function tick(): Promise<void> {
  const ping = await database.ping();
  if (ping.status === "down") {
    // Loga só quando a situação muda, para não inundar o terminal a cada tentativa.
    if (ping.message !== lastProblem) log.error({ check: "database", retryInSeconds: env.WORKER_HEARTBEAT_SECONDS }, ping.message);
    lastProblem = ping.message;
    return;
  }
  try {
    await database.recordHeartbeat();
    if (lastProblem) log.info({ check: "database" }, "conexão com o PostgreSQL restabelecida");
    lastProblem = null;
  } catch (error) {
    log.error({ err: error }, "falha ao registrar heartbeat");
  }
}

await tick();
const timer = setInterval(() => void tick(), env.WORKER_HEARTBEAT_SECONDS * 1000);
log.info({ heartbeatSeconds: env.WORKER_HEARTBEAT_SECONDS }, "worker no ar");

const shutdown = async (): Promise<void> => {
  clearInterval(timer);
  await database.close();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
