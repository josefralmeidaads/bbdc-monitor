import { loadRootEnvFile, parseEnv, workerEnvSchema } from "@bbdc/config";
import { createDatabase } from "@bbdc/database";
import { B3_CALENDAR } from "@bbdc/domain";
import { pino } from "pino";
import { Mt5Provider } from "./mt5-provider.js";
import { BarCollector } from "./bar-collector.js";
import { RealtimeCollector } from "./realtime-collector.js";

/**
 * Worker: heartbeat em `job_runs` (ticket 04) e leitura do MT5 da corretora a cada 2 s no pregão (ADR-0010,
 * fonte padrão; brapi removida em 10/11/2026). Avaliação do plano e push chegam nos tickets 14/15.
 */
loadRootEnvFile();
const env = parseEnv(workerEnvSchema);
const log = pino({ name: "worker", redact: ["authorization", "*.authorization", "headers.authorization"] });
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
/** ADR-0010: MT5 da corretora a cada 2 s no pregão (fonte padrão; 5 s até 10/11/2026). Snapshot repetido não vira linha nova. */
const REALTIME_TICK_MS = 2_000;
/** ADR-0011: barras M1 para o gráfico no mesmo ritmo da cotação (2 s; os 30 s de antes deixavam o candle até 1 min atrás do MT5). */
const BARS_TICK_MS = 2_000;
const mt5 = env.MT5_ENABLED ? new Mt5Provider({ bridgeUrl: env.MT5_BRIDGE_URL, serverUtcOffsetHours: env.MT5_SERVER_UTC_OFFSET_HOURS }) : null;
const realtime = mt5
  ? new RealtimeCollector({
      provider: mt5,
      calendar: B3_CALENDAR,
      symbols: COLLECTED_SYMBOLS,
      saveQuote: (quote) => database.saveQuoteSnapshot(quote),
      recordRun: (run) => database.recordRealtimeCollection(run),
      log,
    })
  : null;

const barCollector = mt5
  ? new BarCollector({
      source: mt5,
      calendar: B3_CALENDAR,
      symbols: COLLECTED_SYMBOLS,
      latestBarStart: (symbol, market) => database.latestBarStart(symbol, market),
      saveBars: (input) => database.saveBars(input),
      saveSessionDeals: (input) => database.saveSessionDeals(input),
      log,
    })
  : null;

let readingBars = false;
async function barsTick(): Promise<void> {
  if (!barCollector || readingBars) return;
  readingBars = true;
  try {
    await barCollector.tick(new Date());
  } catch (error) {
    log.error({ err: error }, "falha ao gravar barras do MT5");
  } finally {
    readingBars = false;
  }
}

let readingRealtime = false;
async function realtimeTick(): Promise<void> {
  if (!realtime || readingRealtime) return;
  readingRealtime = true;
  try {
    await realtime.tick(new Date());
  } catch (error) {
    log.error({ err: error }, "falha na leitura do MT5");
  } finally {
    readingRealtime = false;
  }
}

await tick();
await realtimeTick();
void barsTick(); // a 1ª carga (7 dias) não segura a subida do worker
const timer = setInterval(() => void tick(), env.WORKER_HEARTBEAT_SECONDS * 1000);
const realtimeTimer = realtime ? setInterval(() => void realtimeTick(), REALTIME_TICK_MS) : null;
const barsTimer = barCollector ? setInterval(() => void barsTick(), BARS_TICK_MS) : null;
log.info(
  {
    heartbeatSeconds: env.WORKER_HEARTBEAT_SECONDS,
    mt5: env.MT5_ENABLED ? `ligado (${env.MT5_BRIDGE_URL}, a cada 2 s no pregão)` : "desligado (MT5_ENABLED=false)",
  },
  "worker no ar",
);

const shutdown = async (): Promise<void> => {
  clearInterval(timer);
  if (realtimeTimer) clearInterval(realtimeTimer);
  if (barsTimer) clearInterval(barsTimer);
  await database.close();
  process.exit(0);
};
process.once("SIGINT", () => void shutdown());
process.once("SIGTERM", () => void shutdown());
