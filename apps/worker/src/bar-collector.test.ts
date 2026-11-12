import { B3_CALENDAR, type MarketSegment, type PriceBar } from "@bbdc/domain";
import { describe, expect, it } from "vitest";
import { BarCollector, type BarSource } from "./bar-collector.js";

const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
const bar = (at: Date): PriceBar => ({ start: at, open: "13.48", high: "13.52", low: "13.48", close: "13.51", volume: "100" });
const silentLog = { info: () => undefined, warn: () => undefined, error: () => undefined };

function setup(latest: Partial<Record<string, Date>> = {}, fail = false, session: { date: string; deals: number } | null = null) {
  const requests: Array<{ symbol: string; from: Date; to: Date }> = [];
  const saved: Array<{ symbol: string; market: MarketSegment; count: number }> = [];
  const deals: Array<{ symbol: string; market: MarketSegment; sessionDate: string; deals: number }> = [];
  const source: BarSource = {
    getBars: (symbol, from, to) => {
      requests.push({ symbol, from, to });
      return Promise.resolve(fail ? { ok: false, error: { code: "UNAVAILABLE" } } : { ok: true, bars: [bar(to)], session });
    },
  };
  const collector = new BarCollector({
    source,
    calendar: B3_CALENDAR,
    symbols: ["BBDC3", "BBDC3F"],
    latestBarStart: (symbol) => Promise.resolve(latest[symbol] ?? null),
    saveBars: ({ symbol, market, bars }) => {
      saved.push({ symbol, market, count: bars.length });
      return Promise.resolve(bars.length);
    },
    saveSessionDeals: ({ symbol, market, sessionDate, deals: count }) => {
      deals.push({ symbol, market, sessionDate, deals: count });
      return Promise.resolve();
    },
    listBars: () => Promise.resolve([]),
    lastReconciledSession: () => Promise.resolve(null),
    recordReconciliation: () => Promise.resolve(),
    commitReconciliation: () => Promise.resolve(),
    log: silentLog,
  });
  return { collector, requests, saved, deals };
}

describe("BarCollector — copia M1 do MT5 para o banco (ADR-0011)", () => {
  // Ticket 42: a “Qtd. Negociada” da corretora (8.151 em 10/11/2026) vem do MT5 junto com as barras e é gravada por pregão.
  it("grava os negócios do pregão de cada ativo quando a ponte os informa; sem a informação, não grava nada", async () => {
    const withDeals = setup({}, false, { date: "2026-11-10", deals: 8151 });
    await withDeals.collector.tick(sp("2026-11-10", "18:06"));
    expect(withDeals.deals).toEqual([
      { symbol: "BBDC3", market: "LOTE_PADRAO", sessionDate: "2026-11-10", deals: 8151 },
      { symbol: "BBDC3F", market: "FRACIONARIO", sessionDate: "2026-11-10", deals: 8151 },
    ]);

    const without = setup();
    await without.collector.tick(sp("2026-11-10", "18:06"));
    expect(without.deals).toEqual([]);
  });

  it("1ª execução, mesmo à noite: busca os últimos 7 dias de cada ativo; fracionário grava como FRACIONARIO", async () => {
    const { collector, requests, saved } = setup();
    const now = sp("2026-11-10", "20:00");

    await collector.tick(now);

    expect(requests.map((r) => [r.symbol, r.from.toISOString(), r.to.toISOString()])).toEqual([
      ["BBDC3", new Date(now.getTime() - 7 * 86_400_000).toISOString(), new Date(now.getTime() + 60_000).toISOString()],
      ["BBDC3F", new Date(now.getTime() - 7 * 86_400_000).toISOString(), new Date(now.getTime() + 60_000).toISOString()],
    ]);
    expect(saved).toEqual([
      { symbol: "BBDC3", market: "LOTE_PADRAO", count: 1 },
      { symbol: "BBDC3F", market: "FRACIONARIO", count: 1 },
    ]);
  });

  it("no pregão, continua 2 min antes da última barra gravada (a barra corrente é regravada)", async () => {
    const last = sp("2026-11-10", "10:40");
    const { collector, requests } = setup({ BBDC3: last, BBDC3F: last });

    await collector.tick(sp("2026-11-10", "10:41"));

    expect(requests[0]?.from.toISOString()).toBe(new Date(last.getTime() - 120_000).toISOString());
  });

  it("depois da 1ª execução, fora do pregão não consulta o MT5", async () => {
    const { collector, requests } = setup();
    await collector.tick(sp("2026-11-10", "20:00"));

    await collector.tick(sp("2026-11-10", "20:01"));

    expect(requests).toHaveLength(2); // só os 2 ativos da 1ª execução
  });

  it("falha da ponte não derruba o worker nem grava nada", async () => {
    const { collector, saved } = setup({}, true);

    await expect(collector.tick(sp("2026-11-10", "11:00"))).resolves.toEqual({ kind: "failed", code: "UNAVAILABLE" });
    expect(saved).toEqual([]);
  });
});

// Bloco 0 (RETOMADA §2): depois do pregão, o dia inteiro do MT5 é relido e conferido com o banco.
type Run = { status: string; error: string | null; details: unknown };
function reconcileSetup({
  provider = {},
  stored = {},
  reconciled = null,
  fail = false,
  providerFor,
  latest = null,
  log = silentLog,
  commitFails = 0,
}: {
  provider?: Partial<Record<string, PriceBar[]>>;
  stored?: Partial<Record<string, PriceBar[]>>;
  reconciled?: string | null;
  fail?: boolean;
  /** Barras do MT5 pelo início do dia pedido (pregões diferentes). */
  providerFor?: (from: Date) => PriceBar[];
  /** Última barra gravada (coleta do pregão). */
  latest?: Date | null;
  log?: ConstructorParameters<typeof BarCollector>[0]["log"];
  /** Quantas gravações atômicas da conferência falham antes de funcionar (banco fora). */
  commitFails?: number;
} = {}) {
  const requests: Array<{ symbol: string; from: string; to: string }> = [];
  const saved: Array<{ symbol: string; starts: string[] }> = [];
  const runs: Run[] = [];
  const writes: Array<{ symbol: string; bars: readonly PriceBar[] }> = [];
  const commits: Array<{ run: Run; writes: number }> = [];
  let failuresLeft = commitFails;
  let lookups = 0;
  const source: BarSource = {
    getBars: (symbol, from, to) => {
      requests.push({ symbol, from: from.toISOString(), to: to.toISOString() });
      return Promise.resolve(fail ? { ok: false, error: { code: "UNAVAILABLE" } } : { ok: true, bars: providerFor ? providerFor(from) : (provider[symbol] ?? []), session: null });
    },
  };
  const collector = new BarCollector({
    source,
    calendar: B3_CALENDAR,
    symbols: ["BBDC3", "BBDC3F"],
    latestBarStart: () => Promise.resolve(latest),
    saveBars: ({ symbol, bars }) => {
      saved.push({ symbol, starts: bars.map((b) => b.start.toISOString()) });
      writes.push({ symbol, bars });
      return Promise.resolve(bars.length);
    },
    saveSessionDeals: () => Promise.resolve(),
    listBars: (symbol) => Promise.resolve(stored[symbol] ?? []),
    lastReconciledSession: () => {
      lookups += 1;
      return Promise.resolve(reconciled);
    },
    recordReconciliation: (run) => {
      runs.push({ status: run.status, error: run.error, details: run.details });
      return Promise.resolve();
    },
    // Conferência bem-sucedida: registro da execução (com antes/depois) e regravação numa transação só.
    commitReconciliation: ({ run, writes: barWrites }) => {
      if (failuresLeft > 0) {
        failuresLeft -= 1;
        return Promise.reject(new Error("connect ECONNREFUSED 127.0.0.1:5434"));
      }
      commits.push({ run: { status: run.status, error: run.error, details: run.details }, writes: barWrites.length });
      runs.push({ status: run.status, error: run.error, details: run.details });
      for (const w of barWrites) {
        saved.push({ symbol: w.symbol, starts: w.bars.map((b) => b.start.toISOString()) });
        writes.push({ symbol: w.symbol, bars: w.bars });
      }
      return Promise.resolve();
    },
    log,
  });
  return { collector, requests, saved, runs, writes, commits, lookups: () => lookups };
}

const m1 = (time: string, close = "13.31", volume = "100"): PriceBar => ({ start: sp("2026-11-10", time), open: "13.32", high: "13.33", low: "13.30", close, volume });

describe("BarCollector.reconcileIfDue — conferência pós-pregão (bloco 0)", () => {
  it("às 18:30 (fechamento + 30 min) relê o dia inteiro, regrava só o que falta ou mudou e registra MT5 × banco no job_runs", async () => {
    const { collector, requests, saved, runs } = reconcileSetup({
      provider: { BBDC3: [m1("10:00"), m1("17:53"), m1("17:54", "13.31", "966800")], BBDC3F: [m1("10:00"), m1("10:01")] },
      stored: { BBDC3: [m1("10:00"), m1("17:54", "13.31", "2100")], BBDC3F: [m1("10:00"), m1("10:01")] },
    });

    const outcome = await collector.reconcileIfDue(sp("2026-11-10", "18:30"));

    expect(outcome).toEqual({ kind: "reconciled", sessionDate: "2026-11-10", missing: 1, changed: 1, extra: 0 });
    // Dia inteiro em São Paulo: 00:00 de 10/11 até 00:00 de 11/11.
    expect(requests).toEqual([
      { symbol: "BBDC3", from: "2026-11-10T03:00:00.000Z", to: "2026-11-11T03:00:00.000Z" },
      { symbol: "BBDC3F", from: "2026-11-10T03:00:00.000Z", to: "2026-11-11T03:00:00.000Z" },
    ]);
    expect(saved).toEqual([{ symbol: "BBDC3", starts: ["2026-11-10T20:53:00.000Z", "2026-11-10T20:54:00.000Z"] }]);
    expect(runs).toEqual([
      {
        status: "succeeded",
        error: null,
        details: {
          sessionDate: "2026-11-10",
          source: "MT5",
          symbols: [
            {
              symbol: "BBDC3",
              market: "LOTE_PADRAO",
              mt5Bars: 3,
              storedBars: 2,
              missing: ["17:53"],
              changed: ["17:54"],
              extra: [],
              auctionFolded: [],
              written: 2,
              corrections: [
                {
                  at: "17:54",
                  fields: ["volume"],
                  before: { open: "13.32", high: "13.33", low: "13.30", close: "13.31", volume: "2100" },
                  after: { open: "13.32", high: "13.33", low: "13.30", close: "13.31", volume: "966800" },
                },
              ],
            },
            { symbol: "BBDC3F", market: "FRACIONARIO", mt5Bars: 2, storedBars: 2, missing: [], changed: [], extra: [], auctionFolded: [], written: 0, corrections: [] },
          ],
        },
      },
    ]);
  });

  it("P1 rastreabilidade: registro (com antes/depois) e regravação vão numa gravação atômica só — nunca candle trocado sem registro", async () => {
    const { collector, commits } = reconcileSetup({
      provider: { BBDC3: [m1("10:00", "13.31"), m1("10:01", "13.35"), m1("10:02", "13.36")], BBDC3F: [m1("10:00")] },
      stored: { BBDC3: [m1("10:00", "13.30"), m1("10:01", "13.35"), m1("10:02", "13.31")], BBDC3F: [m1("10:00")] },
    });

    await collector.reconcileIfDue(sp("2026-11-10", "18:30"));

    expect(commits).toHaveLength(1);
    expect(commits[0]!.writes).toBe(1); // só o BBDC3 tem o que regravar
    const symbols = (commits[0]!.run.details as { symbols: Array<{ symbol: string; corrections: Array<{ at: string; fields: string[]; before: { close: string }; after: { close: string } }> }> }).symbols;
    expect(symbols[0]!.corrections.map((c) => [c.at, c.fields, c.before.close, c.after.close])).toEqual([
      ["10:00", ["close"], "13.30", "13.31"],
      ["10:02", ["close"], "13.31", "13.36"],
    ]);
  });

  it("banco fora na gravação: a conferência NÃO é dada como feita, nada é regravado e ela é refeita depois, uma vez só", async () => {
    const warnings: string[] = [];
    const { collector, commits } = reconcileSetup({
      provider: { BBDC3: [m1("10:00", "13.31")], BBDC3F: [m1("10:00")] },
      stored: { BBDC3: [m1("10:00", "13.30")], BBDC3F: [m1("10:00")] },
      commitFails: 1,
      log: { ...silentLog, warn: (_: unknown, message: string) => void warnings.push(message) },
    });

    await expect(collector.reconcileIfDue(sp("2026-11-10", "18:30"))).resolves.toEqual({ kind: "failed", sessionDate: "2026-11-10", code: "PERSIST_FAILED" });
    expect(commits).toEqual([]);
    expect(warnings.join(" ")).toContain("não foi gravada");

    // Antes da nova tentativa (10 min), nada; depois, grava uma vez com as mesmas correções; reexecução não duplica.
    await expect(collector.reconcileIfDue(sp("2026-11-10", "18:35"))).resolves.toEqual({ kind: "idle" });
    await expect(collector.reconcileIfDue(sp("2026-11-10", "18:41"))).resolves.toMatchObject({ kind: "reconciled", changed: 1 });
    await expect(collector.reconcileIfDue(sp("2026-11-10", "18:55"))).resolves.toEqual({ kind: "idle" });
    expect(commits).toHaveLength(1);
  });

  it("o log diz o que foi feito: faltantes E divergentes são regravados pelo MT5 (nunca “só acusados”); minutos só do banco ficam", async () => {
    const warnings: string[] = [];
    const { collector } = reconcileSetup({
      provider: { BBDC3: [m1("10:00"), m1("17:53"), m1("17:54", "13.31", "966800")], BBDC3F: [m1("10:00")] },
      stored: { BBDC3: [m1("10:00"), m1("17:54", "13.31", "2100")], BBDC3F: [m1("10:00")] },
      log: { ...silentLog, warn: (_: unknown, message: string) => void warnings.push(message) },
    });

    await collector.reconcileIfDue(sp("2026-11-10", "18:30"));

    expect(warnings).toEqual(["barras do pregão conferidas com o MT5: faltantes e divergentes regravadas com o valor do MT5; minutos só do banco acusados, não apagados (minutos no job_runs)"]);
  });

  it("antes de fechamento + 30 min não confere o pregão do dia (o leilão das 18:05 ainda pode chegar)", async () => {
    const { collector, requests } = reconcileSetup({ provider: { BBDC3: [m1("10:00")], BBDC3F: [m1("10:00")] }, reconciled: "2026-11-09" });

    await expect(collector.reconcileIfDue(sp("2026-11-10", "18:29"))).resolves.toEqual({ kind: "idle" });
    expect(requests).toEqual([]);
  });

  it("worker desligado à noite: no pregão seguinte confere o anterior (pregão de 10/11 às 11:00 de 11/11)", async () => {
    const { collector, requests } = reconcileSetup({ provider: { BBDC3: [m1("10:00")], BBDC3F: [m1("10:00")] }, reconciled: "2026-11-09" });

    const outcome = await collector.reconcileIfDue(sp("2026-11-11", "11:00"));

    expect(outcome).toMatchObject({ kind: "reconciled", sessionDate: "2026-11-10" });
    expect(requests[0]).toEqual({ symbol: "BBDC3", from: "2026-11-10T03:00:00.000Z", to: "2026-11-11T03:00:00.000Z" });
  });

  it("PC desligado em 09/11 e 10/11: na manhã de 11/11 confere os dois, do mais antigo ao mais novo, uma linha por pregão", async () => {
    const { collector, runs, requests } = reconcileSetup({ reconciled: "2026-11-06", providerFor: (from) => [{ ...m1("10:00"), start: new Date(from.getTime() + 10 * 3_600_000) }] });

    const outcome = await collector.reconcileIfDue(sp("2026-11-11", "09:00"));

    expect(outcome).toMatchObject({ kind: "reconciled", sessionDate: "2026-11-10" });
    expect(runs.map((r) => (r.details as { sessionDate: string }).sessionDate)).toEqual(["2026-11-09", "2026-11-10"]);
    expect(requests.map((r) => r.from)).toEqual(["2026-11-09T03:00:00.000Z", "2026-11-09T03:00:00.000Z", "2026-11-10T03:00:00.000Z", "2026-11-10T03:00:00.000Z"]);
  });

  it("uma vez por pregão: já conferido no job_runs não relê o MT5, e o job_runs é consultado uma vez só", async () => {
    const done = reconcileSetup({ reconciled: "2026-11-10" });
    await done.collector.reconcileIfDue(sp("2026-11-10", "18:31"));
    await done.collector.reconcileIfDue(sp("2026-11-10", "18:32"));
    expect(done.requests).toEqual([]);
    expect(done.lookups()).toBe(1);

    const fresh = reconcileSetup({ provider: { BBDC3: [m1("10:00")], BBDC3F: [m1("10:00")] } });
    await fresh.collector.reconcileIfDue(sp("2026-11-10", "18:31"));
    await fresh.collector.reconcileIfDue(sp("2026-11-10", "18:32"));
    expect(fresh.requests).toHaveLength(2); // só a 1ª conferência
    expect(fresh.runs).toHaveLength(1);
  });

  it("MT5 indisponível: registra a falha uma vez por pregão, não grava barras e tenta de novo só depois de 10 min", async () => {
    const { collector, requests, saved, runs } = reconcileSetup({ fail: true });

    await expect(collector.reconcileIfDue(sp("2026-11-10", "18:31"))).resolves.toEqual({ kind: "failed", sessionDate: "2026-11-10", code: "UNAVAILABLE" });
    await expect(collector.reconcileIfDue(sp("2026-11-10", "18:40"))).resolves.toEqual({ kind: "idle" });
    await collector.reconcileIfDue(sp("2026-11-10", "18:41"));

    expect(requests).toHaveLength(2); // 18:31 e 18:41 (1º ativo de cada tentativa)
    expect(saved).toEqual([]);
    expect(runs).toEqual([{ status: "failed", error: "Conferência das barras de 10/11/2026 não feita: MT5 sem resposta (UNAVAILABLE). Nova tentativa em 10 min.", details: { sessionDate: "2026-11-10" } }]);
  });

  it("MT5 sem nenhuma barra num dia de pregão do calendário é falha (histórico não carregado), nunca “conferido”", async () => {
    const { collector, runs, saved } = reconcileSetup({ provider: { BBDC3: [], BBDC3F: [m1("10:00")] }, stored: { BBDC3: [m1("10:00")] } });

    await expect(collector.reconcileIfDue(sp("2026-11-10", "18:31"))).resolves.toEqual({ kind: "failed", sessionDate: "2026-11-10", code: "NO_BARS" });
    expect(saved).toEqual([]);
    expect(runs).toEqual([{ status: "failed", error: "Conferência das barras de 10/11/2026 não feita: o MT5 não devolveu nenhuma barra de BBDC3 (histórico não carregado?). Nova tentativa em 10 min.", details: { sessionDate: "2026-11-10" } }]);
  });
});

// Ticket 43: o Home Broker e o histórico do MT5 mostram o leilão de fechamento somado na 17:54; ao vivo o terminal
// monta um candle às 18:05. O banco grava já somado (decisão do investidor, 11/11/2026).
describe("BarCollector — leilão de fechamento somado na gravação (ticket 43)", () => {
  const live = { BBDC3: [m1("17:53", "13.33", "42600"), { ...m1("17:54", "13.31", "7300"), open: "13.32" }, m1("18:05", "13.31", "964700")], BBDC3F: [m1("17:54")] };

  it("no leilão, lê desde 30 min antes do call (a 17:54 vem junto) e grava o 18:05 dentro da 17:54: 972.000", async () => {
    const { collector, requests, writes } = reconcileSetup({ provider: live, latest: sp("2026-11-10", "17:54") });

    await collector.tick(sp("2026-11-10", "18:06"));

    expect(requests[0]).toEqual({ symbol: "BBDC3", from: sp("2026-11-10", "17:25").toISOString(), to: sp("2026-11-10", "18:07").toISOString() });
    expect(writes[0]?.bars.map((b) => [b.start.toISOString(), b.volume])).toEqual([
      [sp("2026-11-10", "17:53").toISOString(), "42600"],
      [sp("2026-11-10", "17:54").toISOString(), "972000"],
    ]);
  });

  it("no meio do pregão continua 2 min antes da última barra (nada muda fora do call)", async () => {
    const { collector, requests } = reconcileSetup({ provider: live, latest: sp("2026-11-10", "14:30") });

    await collector.tick(sp("2026-11-10", "14:31"));

    expect(requests[0]?.from).toBe(sp("2026-11-10", "14:28").toISOString());
  });

  it("conferência às 18:30 com o MT5 ainda mostrando o 18:05 separado e o banco já somado: igual, nada a regravar", async () => {
    const stored = { BBDC3: [m1("17:53", "13.33", "42600"), { ...m1("17:54", "13.31", "972000"), open: "13.32" }], BBDC3F: [m1("17:54")] };
    const { collector, saved, runs } = reconcileSetup({ provider: live, stored });

    await expect(collector.reconcileIfDue(sp("2026-11-10", "18:30"))).resolves.toEqual({ kind: "reconciled", sessionDate: "2026-11-10", missing: 0, changed: 0, extra: 0 });
    expect(saved).toEqual([]);
    expect((runs[0]?.details as { symbols: Array<{ mt5Bars: number }> }).symbols[0]?.mt5Bars).toBe(2);
  });
});

