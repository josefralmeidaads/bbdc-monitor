import { createHash } from "node:crypto";
import { setTimeout as sleep } from "node:timers/promises";
import { findRepoRoot, loadRootEnvFile, parseEnv, workerEnvSchema } from "@bbdc/config";
import { BAR_BACKFILL_JOB, createBackup, createDatabase, databaseOf, resolveBackupDir, type SaveBarsInput } from "@bbdc/database";
import { B3_CALENDAR, Decimal, foldClosingAuction, lastClosedSession, marketOf, reconcileBars, saoPauloDate, saoPauloTime, sessionDayBounds, type PriceBar } from "@bbdc/domain";
import { COLLECTED_SYMBOLS } from "./collected-symbols.js";
import { Mt5Provider } from "./mt5-provider.js";

/**
 * `pnpm bars:backfill <AAAA-MM-DD> [--aplicar --impressao <hash>]` — recuperação histórica (12/11/2026): insere SÓ
 * os candles M1 que o MT5 tem e o banco não, de UM pregão anterior a hoje. Sem `--aplicar` só simula, lista cada
 * candle e imprime a impressão digital (sha256) da lista. Recusa (sem gravar nada) se o pregão tiver candle
 * divergente, só no banco ou leilão separado, se algum candle do MT5 for inválido, ou se a lista a gravar não tiver
 * a MESMA impressão da simulação. Com `--aplicar`: backup conferido antes, INSERT puro numa transação única com o
 * registro `bars.backfill` (candle existente ⇒ erro ⇒ nada gravado) e nova conferência. Tempo: o mesmo `Mt5Provider`
 * do coletor (uma conversão só). Só barras: carteira, lançamentos, caixa e auditoria não são tocados.
 * Revisão independente (sessão 17): falha DEPOIS de gravar não vira registro `failed` (a gravação aconteceu).
 */
const args = process.argv.slice(2);
const apply = args.includes("--aplicar");
const sessionDate = args.find((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
const fingerprintArg = args.includes("--impressao") ? (args[args.indexOf("--impressao") + 1] ?? null) : null;

const ohlcv = (b: PriceBar) => `${b.open}/${b.high}/${b.low}/${b.close} vol ${b.volume}`;

/** Data real do calendário (2026-02-30 não passa). */
const isCalendarDate = (iso: string) => new Date(`${iso}T12:00:00Z`).toISOString().slice(0, 10) === iso;

/** Problemas de um candle do MT5 antes de gravar (vazio = válido). */
function invalid(bar: PriceBar, from: Date, to: Date): string[] {
  const problems: string[] = [];
  if (bar.start.getUTCSeconds() !== 0 || bar.start.getUTCMilliseconds() !== 0) problems.push("início fora da virada do minuto");
  if (bar.start < from || bar.start >= to) problems.push("fora do pregão pedido");
  const [open, high, low, close] = [bar.open, bar.high, bar.low, bar.close].map((v) => new Decimal(v));
  if ([open, high, low, close].some((v) => !v!.isFinite() || v!.lte(0))) problems.push("preço não positivo");
  else if (low!.gt(Decimal.min(open!, close!)) || high!.lt(Decimal.max(open!, close!))) problems.push("OHLC incoerente");
  if (!/^[1-9]\d*$/.test(bar.volume)) problems.push("volume não é inteiro positivo");
  return problems;
}

/** Impressão digital da lista a gravar: ativo, mercado, início e OHLCV de cada candle, em ordem. */
function fingerprint(writes: readonly SaveBarsInput[]): string {
  const lines = writes.flatMap((w) => w.bars.map((b) => `${w.symbol}|${w.market}|${b.start.toISOString()}|${ohlcv(b)}`));
  return createHash("sha256").update(lines.join("\n")).digest("hex");
}

loadRootEnvFile();
const env = parseEnv(workerEnvSchema);
const database = createDatabase({ url: env.DATABASE_URL });
const mt5 = new Mt5Provider({ bridgeUrl: env.MT5_BRIDGE_URL, serverUtcOffsetHours: env.MT5_SERVER_UTC_OFFSET_HOURS });
const startedAt = new Date();
let backupFile: string | null = null;
let committed = false;

/** Leitura (nunca escrita) com até 3 tentativas espaçadas de 1 s: a ponte congela enquanto o terminal está lento. */
async function readMt5Bars(symbol: string, from: Date, to: Date) {
  let last = await mt5.getBars(symbol, from, to);
  for (let attempt = 2; attempt <= 3 && !last.ok; attempt += 1) {
    await sleep(1_000);
    last = await mt5.getBars(symbol, from, to);
  }
  return last;
}

async function plan(from: Date, to: Date) {
  const result: Array<{ symbol: string; write: SaveBarsInput; problems: string[] }> = [];
  for (const symbol of COLLECTED_SYMBOLS) {
    const market = marketOf(symbol);
    const fetched = await readMt5Bars(symbol, from, to);
    if (!fetched.ok) throw new Error(`${symbol}: MT5 indisponível (${fetched.error.code}); abra o MT5 e rode de novo`);
    const provider = foldClosingAuction(fetched.bars, B3_CALENDAR); // mesma regra do coletor e da conferência
    const stored = (await database.listBars(symbol, market, from, to)).bars;
    const r = reconcileBars(stored, provider);
    const missing = new Set(r.missing.map((d) => d.getTime()));
    const bars = provider.filter((b) => missing.has(b.start.getTime()));
    const problems = [
      ...(r.changed.length ? [`${r.changed.length} candle(s) divergente(s) — recuperação só insere; investigue antes`] : []),
      ...(r.extra.length ? [`${r.extra.length} candle(s) só no banco`] : []),
      ...(r.auctionFolded.length ? ["leilão separado no banco (rode pnpm bars:fold-auction)"] : []),
      ...(new Set(bars.map((b) => b.start.getTime())).size !== bars.length ? ["início repetido no MT5"] : []),
      ...bars.flatMap((b) => invalid(b, from, to).map((p) => `${saoPauloTime(b.start)}: ${p}`)),
    ];
    console.log(`${symbol} (${market}, M1, fonte MT5) — MT5 ${r.providerBars} · banco ${r.storedBars} · a inserir ${bars.length}`);
    for (const b of bars) console.log(`  ${b.start.toISOString()}  SP ${sessionDate} ${saoPauloTime(b.start)}  ${ohlcv(b)}`);
    for (const p of problems) console.log(`  ✖ ${p}`);
    result.push({ symbol, write: { symbol, market, source: "MT5", bars, receivedAt: startedAt }, problems });
  }
  return result;
}

try {
  if (!sessionDate || !isCalendarDate(sessionDate)) throw new Error("informe o pregão: pnpm bars:backfill AAAA-MM-DD [--aplicar --impressao <hash da simulação>]");
  const today = saoPauloDate(startedAt);
  // Só pregões ANTERIORES a hoje: no próprio dia o histórico ainda pode receber o leilão e as regravações do fechamento.
  if (sessionDate >= today) throw new Error(`${sessionDate} não é anterior a hoje (${today}): use a conferência automática pós-pregão`);
  const lastClosed = lastClosedSession(startedAt, B3_CALENDAR);
  if (!lastClosed || sessionDate > lastClosed.date) throw new Error(`${sessionDate} não é um pregão fechado (último fechado: ${lastClosed?.date ?? "nenhum"})`);
  const { from, to } = sessionDayBounds(sessionDate);
  console.log(`Banco: ${databaseOf(env.DATABASE_URL)} · pregão ${sessionDate} (${from.toISOString()} até ${to.toISOString()}) · ${apply ? "APLICAR" : "simulação"}`);
  const plans = await plan(from, to);
  const total = plans.reduce((n, p) => n + p.write.bars.length, 0);
  const print = fingerprint(plans.map((p) => p.write));

  if (plans.some((p) => p.problems.length > 0)) {
    console.log("✖ Nada foi gravado: a validação falhou.");
    process.exitCode = 1;
  } else if (total === 0) {
    console.log("✔ Nada a fazer: nenhum candle ausente (ou dia sem pregão no MT5).");
  } else if (!apply) {
    console.log(`Simulação: ${plans.map((p) => `${p.symbol} ${p.write.bars.length}`).join(" · ")} = ${total} candle(s); nada foi gravado.`);
    console.log(`Impressão digital da lista: ${print}`);
    console.log(`Para aplicar exatamente esta lista: pnpm bars:backfill ${sessionDate} --aplicar --impressao ${print}`);
  } else if (fingerprintArg !== print) {
    throw new Error("--aplicar exige --impressao igual à da simulação (a lista a gravar mudou ou não foi conferida); nada foi gravado");
  } else {
    const root = findRepoRoot();
    if (!root) throw new Error("raiz do repositório não encontrada");
    const backup = await createBackup({ url: env.DATABASE_URL, container: env.POSTGRES_CONTAINER, dir: resolveBackupDir(env.BACKUP_DIR, root), keep: env.BACKUP_KEEP });
    backupFile = backup.manifest.file;
    console.log(`✔ Backup conferido antes da gravação: ${backupFile} (sha256 ${backup.manifest.sha256.slice(0, 12)}…, quote_bars ${backup.manifest.tables.quote_bars?.rows ?? "?"} linhas)`);
    // Replaneja depois do backup e exige a MESMA impressão: o que entra é exatamente o que foi simulado.
    const final = await plan(from, to);
    if (final.some((p) => p.problems.length > 0) || fingerprint(final.map((p) => p.write)) !== print) throw new Error("a lista mudou entre a simulação e a gravação; nada foi gravado");
    const details = {
      reason: `recuperação histórica de candles ausentes do pregão ${sessionDate}`,
      origin: "pnpm bars:backfill",
      sessionDate,
      source: "MT5",
      timeframe: "M1",
      backup: backupFile,
      fingerprint: print,
      symbols: final.map((p) => ({ symbol: p.symbol, market: p.write.market, inserted: p.write.bars.length, bars: p.write.bars.map((b) => ({ start: b.start.toISOString(), open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume })) })),
    };
    const inserted = await database.insertMissingBars({ run: { status: "succeeded", startedAt, finishedAt: new Date(), error: null, details }, writes: final.map((p) => p.write) });
    committed = true;
    console.log(`✔ ${inserted} candle(s) inseridos numa transação, com o registro ${BAR_BACKFILL_JOB}.`);
    for (const symbol of COLLECTED_SYMBOLS) {
      const fetched = await readMt5Bars(symbol, from, to);
      if (!fetched.ok) throw new Error(`${symbol}: MT5 indisponível na conferência final`);
      const r = reconcileBars((await database.listBars(symbol, marketOf(symbol), from, to)).bars, foldClosingAuction(fetched.bars, B3_CALENDAR));
      const diff = r.missing.length + r.changed.length + r.extra.length + r.auctionFolded.length;
      console.log(`${diff === 0 ? "✔" : "✖"} ${symbol}: MT5 ${r.providerBars} · banco ${r.storedBars} · faltando ${r.missing.length} · divergentes ${r.changed.length} · só no banco ${r.extra.length}`);
      if (diff !== 0) process.exitCode = 1;
    }
  }
} catch (error) {
  const message = `${error instanceof Error ? error.message : String(error)}`.slice(0, 300);
  process.exitCode = 1;
  if (committed) {
    // A gravação JÁ aconteceu (registro `succeeded` na mesma transação): só a conferência final falhou. Não registra
    // `failed` para a mesma execução; confira com `pnpm bars:check`.
    console.error(`✖ Candles gravados, mas a conferência final falhou: ${message}. Rode pnpm bars:check.`);
  } else {
    console.error(`✖ Recuperação interrompida: ${message}`);
    // Falha depois do backup e antes de gravar: registra (a transação dos candles foi desfeita ou nem começou).
    if (backupFile) await database.recordJobRun(BAR_BACKFILL_JOB, { status: "failed", startedAt, finishedAt: new Date(), error: `Recuperação interrompida: ${message}`, details: { backup: backupFile, sessionDate } }).catch(() => undefined);
  }
} finally {
  await database.close();
}
