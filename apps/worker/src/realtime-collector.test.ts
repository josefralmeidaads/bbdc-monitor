import type { JobRunRecord } from "@bbdc/database";
import { B3_CALENDAR, type MarketDataProvider, type NormalizedQuote, type ProviderResult } from "@bbdc/domain";
import { fakeQuote } from "@bbdc/testing";
import { describe, expect, it } from "vitest";
import { RealtimeCollector } from "./realtime-collector.js";

const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
const silent = { info: () => undefined, warn: () => undefined, error: () => undefined };

function scripted(...results: ProviderResult[]): MarketDataProvider & { calls: number } {
  const queue = [...results];
  return {
    calls: 0,
    getQuotes() {
      this.calls += 1;
      return Promise.resolve(queue.shift() ?? { ok: false, error: { code: "UNAVAILABLE" } });
    },
  };
}

const ok = (at: Date, price = "13.40"): ProviderResult => ({ ok: true, quotes: [fakeQuote({ price, marketTimestamp: at })] });
const down: ProviderResult = { ok: false, error: { code: "UNAVAILABLE" } };

function setup(provider: MarketDataProvider) {
  const runs: JobRunRecord[] = [];
  const saved: NormalizedQuote[] = [];
  const collector = new RealtimeCollector({
    provider,
    calendar: B3_CALENDAR,
    symbols: ["BBDC3", "BBDC3F"],
    saveQuote: (quote) => {
      saved.push(quote);
      return Promise.resolve({ id: `q${saved.length}`, inserted: true });
    },
    recordRun: (run) => {
      runs.push(run);
      return Promise.resolve();
    },
    log: silent,
  });
  return { collector, runs, saved };
}

describe("RealtimeCollector — MT5 a cada 5 s durante o pregão (ADR-0010)", () => {
  it("consulta a cada tick no pregão e no call de fechamento, gravando cada cotação", async () => {
    const provider = scripted(ok(sp("2026-11-10", "11:00")), ok(sp("2026-11-10", "17:57"), "13.41"));
    const { collector, saved } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "11:00"))).toEqual({ kind: "collected", inserted: 1 });
    expect(await collector.tick(sp("2026-11-10", "17:57"))).toEqual({ kind: "collected", inserted: 1 });
    expect(saved.map((q) => q.price)).toEqual(["13.40", "13.41"]);
  });

  it("continua até 30 min depois do fechamento: o leilão de fechamento sai depois das 18h (visto em 09/11: 18:06:14)", async () => {
    const provider = scripted(ok(sp("2026-11-10", "18:06")), ok(sp("2026-11-10", "18:06")));
    const { collector } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "18:07"))).toEqual({ kind: "collected", inserted: 1 });
    expect(await collector.tick(sp("2026-11-10", "18:30"))).toEqual({ kind: "collected", inserted: 1 });
    expect(await collector.tick(sp("2026-11-10", "18:31"))).toEqual({ kind: "idle" });
  });

  it.each([
    ["pré-abertura", "2026-11-10", "09:50"],
    ["mais de 30 min depois do fechamento", "2026-11-10", "18:31"],
    ["sábado", "2026-11-14", "11:00"],
    ["feriado", "2026-11-20", "11:00"],
    ["calendário não configurado", "2027-01-04", "11:00"],
  ] as const)("%s ⇒ não consulta o MT5", async (_case, date, time) => {
    const provider = scripted();
    const { collector } = setup(provider);

    expect(await collector.tick(sp(date, time))).toEqual({ kind: "idle" });
    expect(provider.calls).toBe(0);
  });

  it("registra no /health só as mudanças de estado: caiu, voltou (nunca uma linha a cada 5 s)", async () => {
    const provider = scripted(ok(sp("2026-11-10", "11:00")), ok(sp("2026-11-10", "11:00")), down, down, ok(sp("2026-11-10", "11:01")));
    const { collector, runs } = setup(provider);

    for (const time of ["11:00", "11:00", "11:00", "11:01", "11:01"]) await collector.tick(sp("2026-11-10", time));

    expect(runs.map((r) => [r.status, r.error])).toEqual([
      ["succeeded", null],
      ["failed", "MT5 sem resposta (terminal fechado, deslogado ou ponte desligada): a tela mostra a última cotação gravada."],
      ["succeeded", null],
    ]);
  });

  it("falha não para o coletor: volta a consultar no tick seguinte", async () => {
    const provider = scripted(down, ok(sp("2026-11-10", "11:00")));
    const { collector } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "11:00"))).toEqual({ kind: "failed", code: "UNAVAILABLE" });
    expect(await collector.tick(sp("2026-11-10", "11:00"))).toEqual({ kind: "collected", inserted: 1 });
  });
});
