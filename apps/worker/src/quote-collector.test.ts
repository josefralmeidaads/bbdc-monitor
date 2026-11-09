import type { JobRunRecord } from "@bbdc/database";
import { B3_CALENDAR, type MarketDataProvider, type NormalizedQuote, type ProviderResult } from "@bbdc/domain";
import { fakeQuote } from "@bbdc/testing";
import { describe, expect, it } from "vitest";
import { QuoteCollector } from "./quote-collector.js";

const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
const silent = { info: () => undefined, warn: () => undefined, error: () => undefined };

/** Provedor roteirizado: cada chamada consome a próxima resposta. */
function scripted(...results: ProviderResult[]): MarketDataProvider & { calls: number } {
  const queue = [...results];
  return {
    calls: 0,
    getQuotes() {
      this.calls += 1;
      const next = queue.shift();
      if (!next) throw new Error("chamada inesperada ao provedor");
      return Promise.resolve(next);
    },
  };
}

const quotes = (at: Date): NormalizedQuote[] => [
  fakeQuote({ price: "13.42", marketTimestamp: at }),
  fakeQuote({ symbol: "BBDC3F", market: "FRACIONARIO", price: "13.42", marketTimestamp: at }),
];
const ok = (at: Date): ProviderResult => ({ ok: true, quotes: quotes(at) });

function setup(provider: MarketDataProvider | null) {
  const runs: JobRunRecord[] = [];
  const saved: NormalizedQuote[] = [];
  const collector = new QuoteCollector({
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
    sleep: () => Promise.resolve(),
    log: silent,
  });
  return { collector, runs, saved };
}

describe("QuoteCollector — quando coletar", () => {
  it("coleta uma vez por janela de 15 min e grava os 2 ativos", async () => {
    const provider = scripted(ok(sp("2026-11-10", "10:30")));
    const { collector, runs, saved } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "11:01"))).toEqual({ kind: "collected", inserted: 2, duplicates: 0 });
    expect(await collector.tick(sp("2026-11-10", "11:14"))).toEqual({ kind: "already-collected" });

    expect(provider.calls).toBe(1);
    expect(saved.map((q) => q.symbol)).toEqual(["BBDC3", "BBDC3F"]);
    expect(runs).toEqual([{ status: "succeeded", startedAt: sp("2026-11-10", "11:01"), finishedAt: expect.any(Date) as Date, error: null }]);
  });

  it("fora do pregão e antes da coleta pós-fechamento ⇒ não chama o provedor", async () => {
    const provider = scripted();
    const { collector, runs } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "09:50"))).toEqual({ kind: "idle" });
    expect(await collector.tick(sp("2026-11-14", "11:00"))).toEqual({ kind: "idle" }); // sábado
    expect(provider.calls).toBe(0);
    expect(runs).toEqual([]);
  });

  it("sem BRAPI_TOKEN ⇒ não coleta e registra o motivo uma única vez", async () => {
    const { collector, runs } = setup(null);

    expect(await collector.tick(sp("2026-11-10", "11:00"))).toEqual({ kind: "no-token" });
    expect(await collector.tick(sp("2026-11-10", "11:15"))).toEqual({ kind: "no-token" });

    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ status: "failed", error: "BRAPI_TOKEN ausente no .env: coleta de cotações desligada." });
  });

  it("calendário não configurado (2027) ⇒ para e avisa, uma vez por dia (decisão do investidor)", async () => {
    const provider = scripted();
    const { collector, runs } = setup(provider);

    expect(await collector.tick(sp("2027-01-04", "11:00"))).toEqual({ kind: "calendar-not-configured" });
    expect(await collector.tick(sp("2027-01-04", "11:15"))).toEqual({ kind: "calendar-not-configured" });

    expect(provider.calls).toBe(0);
    expect(runs).toHaveLength(1);
    expect(runs[0]?.error).toBe("Calendário B3 não configurado para 04/01/2027: coleta parada até cadastrar a grade e os feriados.");
  });
});

describe("QuoteCollector — erros do provedor (spec 040)", () => {
  it("429 ⇒ pausa pelo Retry-After e retoma depois", async () => {
    const provider = scripted({ ok: false, error: { code: "RATE_LIMITED", retryAfterSeconds: 1200 } }, ok(sp("2026-11-10", "11:00")));
    const { collector, runs } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "11:01"))).toEqual({ kind: "failed", code: "RATE_LIMITED" });
    expect(await collector.tick(sp("2026-11-10", "11:16"))).toEqual({ kind: "paused" }); // 15 min < 20 min
    expect(await collector.tick(sp("2026-11-10", "11:31"))).toMatchObject({ kind: "collected" });

    expect(provider.calls).toBe(2);
    expect(runs[0]?.error).toBe("brapi recusou por limite (429): nova tentativa depois de 1200 s.");
  });

  it("429 sem Retry-After ⇒ espera 60 s", async () => {
    const provider = scripted({ ok: false, error: { code: "RATE_LIMITED", retryAfterSeconds: null } });
    const { collector, runs } = setup(provider);

    await collector.tick(sp("2026-11-10", "11:01"));

    expect(runs[0]?.error).toBe("brapi recusou por limite (429): nova tentativa depois de 60 s.");
  });

  it("timeout/indisponível ⇒ até 3 tentativas; depois registra falha e não grava nada", async () => {
    const timeout: ProviderResult = { ok: false, error: { code: "TIMEOUT" } };
    const provider = scripted(timeout, timeout, timeout);
    const { collector, runs, saved } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "11:01"))).toEqual({ kind: "failed", code: "TIMEOUT" });

    expect(provider.calls).toBe(3);
    expect(saved).toEqual([]);
    expect(runs[0]?.error).toBe("brapi não respondeu (TIMEOUT) após 3 tentativas; a tela segue com a última cotação gravada.");
  });

  it("falha transitória seguida de sucesso ⇒ coleta normalmente", async () => {
    const provider = scripted({ ok: false, error: { code: "UNAVAILABLE" } }, ok(sp("2026-11-10", "11:00")));
    const { collector } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "11:01"))).toMatchObject({ kind: "collected" });
    expect(provider.calls).toBe(2);
  });

  it("401/403 ⇒ para a coleta até reiniciar o worker (sem insistir com token recusado)", async () => {
    const provider = scripted({ ok: false, error: { code: "UNAUTHORIZED" } });
    const { collector, runs } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "11:01"))).toEqual({ kind: "failed", code: "UNAUTHORIZED" });
    expect(await collector.tick(sp("2026-11-10", "11:16"))).toEqual({ kind: "stopped" });

    expect(provider.calls).toBe(1);
    expect(runs).toHaveLength(1);
    expect(runs[0]?.error).toBe("brapi recusou o token (401/403): coleta parada até corrigir BRAPI_TOKEN e reiniciar o worker.");
  });

  it("payload inválido ⇒ não tenta de novo na mesma janela e não grava nada", async () => {
    const provider = scripted({ ok: false, error: { code: "INVALID_PAYLOAD" } });
    const { collector, saved } = setup(provider);

    expect(await collector.tick(sp("2026-11-10", "11:01"))).toEqual({ kind: "failed", code: "INVALID_PAYLOAD" });
    expect(await collector.tick(sp("2026-11-10", "11:05"))).toEqual({ kind: "already-collected" });
    expect(saved).toEqual([]);
  });
});
