import { loadRootEnvFile, parseEnv, workerEnvSchema } from "@bbdc/config";
import { createDatabase } from "@bbdc/database";
import { B3_CALENDAR } from "@bbdc/domain";
import { pino } from "pino";
import { BrapiProvider } from "./brapi-provider.js";
import { QuoteCollector } from "./quote-collector.js";

/**
 * Worker: heartbeat em `job_runs` (ticket 04) e coleta da brapi a cada 15 min no pregão + 1 pós-fechamento
 * (ticket 09). Avaliação do plano e push chegam nos tickets 14/15.
 */
loadRootEnvFile();
const env = parseEnv(workerEnvSchema);
// O token nunca é logado: o redact cobre o caso de algum objeto com header escapar para o log.
const log = pino({ name: "worker", redact: ["authorization", "*.authorization", "headers.authorization", "BRAPI_TOKEN"] });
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

/** Símbolos do plano: lote padrão marca a posição; fracionário aparece separado (ADR-0006 §4). */
const COLLECTED_SYMBOLS = ["BBDC3", "BBDC3F"] as const;
const COLLECTOR_TICK_MS = 60_000;

const collector = new QuoteCollector({
  provider: env.BRAPI_TOKEN ? new BrapiProvider({ token: env.BRAPI_TOKEN }) : null,
  calendar: B3_CALENDAR,
  symbols: COLLECTED_SYMBOLS,
  saveQuote: (quote) => database.saveQuoteSnapshot(quote),
  recordRun: (run) => database.recordQuoteCollection(run),
  log,
});

let collecting = false;
async function collectTick(): Promise<void> {
  if (collecting) return; // 1 requisição simultânea no plano Gratuito: nunca sobrepõe ticks
  collecting = true;
  try {
    await collector.tick(new Date());
  } catch (error) {
    log.error({ err: error }, "falha na coleta de cotações");
  } finally {
    collecting = false;
  }
}

await tick();
await collectTick();
const timer = setInterval(() => void tick(), env.WORKER_HEARTBEAT_SECONDS * 1000);
const collectorTimer = setInterval(() => void collectTick(), COLLECTOR_TICK_MS);
log.info(
  { heartbeatSeconds: env.WORKER_HEARTBEAT_SECONDS, quoteSource: env.BRAPI_TOKEN ? "brapi (Gratuito, ~30 min)" : "desligada (sem BRAPI_TOKEN)" },
  "worker no ar",
);

const shutdown = async (): Promise<void> => {
  clearInterval(timer);
  clearInterval(collectorTimer);
  await database.close();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
