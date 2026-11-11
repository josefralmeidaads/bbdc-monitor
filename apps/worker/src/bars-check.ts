import { loadRootEnvFile, parseEnv, workerEnvSchema } from "@bbdc/config";
import { createDatabase } from "@bbdc/database";
import { B3_CALENDAR, foldClosingAuction, lastClosedSession, marketOf, reconcileBars, saoPauloTime, sessionDayBounds } from "@bbdc/domain";
import { COLLECTED_SYMBOLS } from "./collected-symbols.js";
import { Mt5Provider } from "./mt5-provider.js";

/**
 * `pnpm bars:check [pregões=5]` — conferência **somente leitura** das barras M1 gravadas contra o MT5 (bloco 0).
 * Mesma regra da conferência automática do worker (`reconcileBars`), mas não grava nada: só mostra.
 */
const list = (minutes: Date[]) => (minutes.length === 0 ? "0" : `${minutes.length} (${minutes.slice(0, 8).map(saoPauloTime).join(", ")}${minutes.length > 8 ? ", …" : ""})`);

loadRootEnvFile();
const env = parseEnv(workerEnvSchema);
const sessions = Math.min(Math.max(Number(process.argv[2] ?? 5) || 5, 1), 20);
const mt5 = new Mt5Provider({ bridgeUrl: env.MT5_BRIDGE_URL, serverUtcOffsetHours: env.MT5_SERVER_UTC_OFFSET_HOURS });
const database = createDatabase({ url: env.DATABASE_URL });

let cursor = new Date();
let problems = 0;
try {
  for (let i = 0; i < sessions; i += 1) {
    const session = lastClosedSession(cursor, B3_CALENDAR);
    if (!session) break;
    const { from, to } = sessionDayBounds(session.date);
    for (const symbol of COLLECTED_SYMBOLS) {
      const result = await mt5.getBars(symbol, from, to);
      if (!result.ok) {
        console.log(`${session.date} ${symbol.padEnd(6)} MT5 indisponível (${result.error.code})`);
        problems += 1;
        continue;
      }
      const stored = (await database.listBars(symbol, marketOf(symbol), from, to)).bars;
      const r = reconcileBars(stored, foldClosingAuction(result.bars, B3_CALENDAR)); // mesma regra do coletor (ticket 43)
      // Leilão separado no banco (antes do ticket 43 ou backup antigo) é diferença: corrigir com pnpm bars:fold-auction.
      const ok = r.missing.length + r.changed.length + r.extra.length + r.auctionFolded.length === 0 && r.providerBars > 0;
      if (!ok) problems += 1;
      console.log(
        `${session.date} ${symbol.padEnd(6)} MT5 ${String(r.providerBars).padStart(3)} · banco ${String(r.storedBars).padStart(3)} · faltando ${list(r.missing)} · divergentes ${list(r.changed)} · só no banco ${list(r.extra)}${r.auctionFolded.length ? ` · leilão separado no banco ${list(r.auctionFolded)} (rode pnpm bars:fold-auction)` : ""} ${ok ? "✔" : "✖"}`,
      );
    }
    cursor = new Date(from.getTime() - 1);
  }
} finally {
  await database.close();
}
console.log(problems === 0 ? "✔ Banco igual ao MT5 em todos os pregões conferidos." : `✖ ${problems} conferência(s) com diferença. O worker confere e corrige sozinho só o último pregão fechado; dias antigos ficam como estão.`);
process.exitCode = problems === 0 ? 0 : 1;
