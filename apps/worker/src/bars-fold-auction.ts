import { findRepoRoot, loadRootEnvFile, parseEnv, workerEnvSchema } from "@bbdc/config";
import { BAR_CORRECTION_JOB, createBackup, createDatabase, resolveBackupDir, type Database } from "@bbdc/database";
import { B3_CALENDAR, Decimal, marketOf, planAuctionFold, planConflicts, saoPauloDate, saoPauloTime, sessionDayBounds, type AuctionFoldPlan, type PriceBar } from "@bbdc/domain";
import { COLLECTED_SYMBOLS } from "./collected-symbols.js";
import { Mt5Provider } from "./mt5-provider.js";

/**
 * `pnpm bars:fold-auction [--aplicar]` — correção explícita do histórico (ticket 43): soma o leilão de fechamento
 * gravado separado (ex.: 18:05 de 10/11/2026) na última barra antes do call, como o Home Broker e o histórico do MT5.
 * Sem `--aplicar` só simula. Com `--aplicar`: confere o plano contra o histórico do MT5 de cada dia afetado (sem MT5 ou
 * com divergência, não aplica nada — trava contra somar o leilão duas vezes), backup conferido, uma transação por ativo,
 * nova conferência (plano vazio e totais do dia iguais) e registro no `job_runs` (sucesso ou falha). Só barras (a
 * `quote_bars` só aceita a fonte MT5); nunca carteira ou cotações. O worker pode seguir ligado: fora do pregão ele não
 * toca em dias anteriores, e no pregão só regrava os últimos minutos do dia corrente.
 */
const apply = process.argv.includes("--aplicar");
/** Antes da 1ª barra do banco (coleta começou em 03/11/2026): pega o histórico inteiro gravado. */
const HISTORY_START = new Date("2026-01-01T03:00:00.000Z");

const ohlcv = (b: PriceBar) => `${b.open}/${b.high}/${b.low}/${b.close} vol ${b.volume}`;
const label = (at: Date) => `${saoPauloDate(at).slice(8, 10)}/${saoPauloDate(at).slice(5, 7)} ${saoPauloTime(at)}`;
const isEmpty = (plan: AuctionFoldPlan) => plan.upsert.length + plan.remove.length === 0;

/** Por pregão: volume somado, máxima, mínima, abertura e fechamento — não podem mudar com a correção. */
function dayTotals(bars: readonly PriceBar[]): Map<string, string> {
  const days = new Map<string, PriceBar[]>();
  for (const b of [...bars].sort((x, y) => x.start.getTime() - y.start.getTime())) days.set(saoPauloDate(b.start), [...(days.get(saoPauloDate(b.start)) ?? []), b]);
  const totals = new Map<string, string>();
  for (const [day, list] of days) {
    const volume = list.reduce((sum, b) => sum + BigInt(b.volume), 0n);
    const high = Decimal.max(...list.map((b) => b.high)).toFixed(2);
    const low = Decimal.min(...list.map((b) => b.low)).toFixed(2);
    totals.set(day, `abr ${list[0]!.open} máx ${high} mín ${low} fch ${list.at(-1)!.close} vol ${volume}`);
  }
  return totals;
}

async function load(database: Database, symbol: string): Promise<PriceBar[]> {
  return (await database.listBars(symbol, marketOf(symbol), HISTORY_START, new Date(Date.now() + 86_400_000))).bars;
}

/** Barras do MT5 dos dias que o plano toca; `null` se a ponte não respondeu. */
async function mt5History(mt5: Mt5Provider, symbol: string, plan: AuctionFoldPlan): Promise<PriceBar[] | null> {
  const days = [...new Set([...plan.upsert.map((b) => b.start), ...plan.remove].map(saoPauloDate))].sort();
  const bars: PriceBar[] = [];
  for (const day of days) {
    const { from, to } = sessionDayBounds(day);
    const result = await mt5.getBars(symbol, from, to);
    if (!result.ok) return null;
    bars.push(...result.bars);
  }
  return bars;
}

loadRootEnvFile();
const env = parseEnv(workerEnvSchema);
const database = createDatabase({ url: env.DATABASE_URL });
const mt5 = new Mt5Provider({ bridgeUrl: env.MT5_BRIDGE_URL, serverUtcOffsetHours: env.MT5_SERVER_UTC_OFFSET_HOURS });
const startedAt = new Date();
const changes: Array<{ symbol: string; rewritten: Array<{ at: string; from: string; to: string }>; removed: string[] }> = [];
let backupFile: string | null = null;
try {
  const plans: Array<{ symbol: string; stored: PriceBar[]; plan: AuctionFoldPlan; conflicts: string[] }> = [];
  for (const symbol of COLLECTED_SYMBOLS) {
    const stored = await load(database, symbol);
    const plan = planAuctionFold(stored, B3_CALENDAR);
    const byStart = new Map(stored.map((b) => [b.start.getTime(), b]));
    if (isEmpty(plan)) {
      console.log(`${symbol}: nada a corrigir (leilão já somado em todos os pregões).`);
      plans.push({ symbol, stored, plan, conflicts: [] });
      continue;
    }
    console.log(`${symbol}:`);
    for (const b of plan.upsert) console.log(`  regravar ${label(b.start)}  ${ohlcv(byStart.get(b.start.getTime())!)}  →  ${ohlcv(b)}`);
    for (const at of plan.remove) console.log(`  remover  ${label(at)}  ${ohlcv(byStart.get(at.getTime())!)}  (somado na barra acima)`);
    const history = await mt5History(mt5, symbol, plan);
    const conflicts = history ? planConflicts(plan, history, B3_CALENDAR) : ["MT5 sem resposta: o plano não pode ser conferido com o histórico (abra o MT5 e rode de novo)"];
    console.log(conflicts.length === 0 ? "  ✔ igual ao histórico do MT5 dos mesmos dias" : `  ✖ não confere com o MT5:\n    - ${conflicts.join("\n    - ")}`);
    plans.push({ symbol, stored, plan, conflicts });
  }

  if (plans.every((p) => isEmpty(p.plan))) {
    console.log("✔ Nada a fazer.");
  } else if (plans.some((p) => p.conflicts.length > 0)) {
    console.log("✖ Nada foi gravado: o plano não confere com o MT5. Investigue antes (pnpm bars:check).");
    process.exitCode = 1;
  } else if (!apply) {
    console.log("Simulação: nada foi gravado. Para aplicar (com backup conferido antes): pnpm bars:fold-auction --aplicar");
  } else {
    const root = findRepoRoot();
    if (!root) throw new Error("raiz do repositório não encontrada");
    const backup = await createBackup({ url: env.DATABASE_URL, container: env.POSTGRES_CONTAINER, dir: resolveBackupDir(env.BACKUP_DIR, root), keep: env.BACKUP_KEEP });
    backupFile = backup.manifest.file;
    console.log(`✔ Backup conferido antes da correção: ${backupFile}`);
    for (const { symbol, stored, plan } of plans) {
      if (isEmpty(plan)) continue;
      await database.rewriteBars({ symbol, market: marketOf(symbol), source: "MT5", upsert: plan.upsert, remove: plan.remove, receivedAt: startedAt });
      changes.push({ symbol, rewritten: plan.upsert.map((b) => ({ at: label(b.start), from: ohlcv(stored.find((s) => s.start.getTime() === b.start.getTime())!), to: ohlcv(b) })), removed: plan.remove.map(label) });
      const after = await load(database, symbol);
      if (!isEmpty(planAuctionFold(after, B3_CALENDAR))) throw new Error(`${symbol}: depois da correção ainda há leilão separado`);
      const [before, now] = [dayTotals(stored), dayTotals(after)];
      for (const [day, total] of before) if (now.get(day) !== total) throw new Error(`${symbol} ${day}: totais do dia mudaram (${total} → ${now.get(day) ?? "sem barras"})`);
      console.log(`✔ ${symbol}: corrigido; totais de cada pregão iguais aos de antes; rodar de novo não muda nada.`);
    }
    await database.recordJobRun(BAR_CORRECTION_JOB, { status: "succeeded", startedAt, finishedAt: new Date(), error: null, details: { reason: "leilão de fechamento somado na última barra antes do call (ticket 43)", backup: backupFile, changes } });
  }
} catch (error) {
  const message = `Correção do leilão interrompida: ${error instanceof Error ? error.message : String(error)}`.slice(0, 300);
  console.error(`✖ ${message}`);
  process.exitCode = 1;
  // O que já foi gravado fica registrado (cada ativo é uma transação); o backup acima desfaz tudo se preciso.
  if (backupFile) await database.recordJobRun(BAR_CORRECTION_JOB, { status: "failed", startedAt, finishedAt: new Date(), error: message, details: { backup: backupFile, changes } }).catch(() => undefined);
} finally {
  await database.close();
}
