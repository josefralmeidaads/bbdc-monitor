import { B3_CALENDAR, type MarketSegment, type PriceBar } from "@bbdc/domain";
import { describe, expect, it } from "vitest";
import { BarCollector, type BarSource } from "./bar-collector.js";

const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
const bar = (at: Date): PriceBar => ({ start: at, open: "13.48", high: "13.52", low: "13.48", close: "13.51", volume: "100" });
const silentLog = { info: () => undefined, warn: () => undefined, error: () => undefined };

function setup(latest: Partial<Record<string, Date>> = {}, fail = false) {
  const requests: Array<{ symbol: string; from: Date; to: Date }> = [];
  const saved: Array<{ symbol: string; market: MarketSegment; count: number }> = [];
  const source: BarSource = {
    getBars: (symbol, from, to) => {
      requests.push({ symbol, from, to });
      return Promise.resolve(fail ? { ok: false, error: { code: "UNAVAILABLE" } } : { ok: true, bars: [bar(to)] });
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
    log: silentLog,
  });
  return { collector, requests, saved };
}

describe("BarCollector — copia M1 do MT5 para o banco (ADR-0011)", () => {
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
