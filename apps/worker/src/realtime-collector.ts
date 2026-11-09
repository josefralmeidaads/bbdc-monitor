import type { JobRunRecord, SaveQuoteResult } from "@bbdc/database";
import { marketClock, type B3Calendar, type MarketDataProvider, type NormalizedQuote, type ProviderError } from "@bbdc/domain";
import type { CollectorLog } from "./quote-collector.js";

export interface RealtimeCollectorDeps {
  provider: MarketDataProvider;
  calendar: B3Calendar;
  symbols: readonly string[];
  saveQuote(quote: NormalizedQuote): Promise<SaveQuoteResult>;
  recordRun(run: JobRunRecord): Promise<void>;
  log: CollectorLog;
}

export type RealtimeTickOutcome = { kind: "collected"; inserted: number } | { kind: "failed"; code: ProviderError["code"] } | { kind: "idle" };

const DOWN_MESSAGE = "MT5 sem resposta (terminal fechado, deslogado ou ponte desligada): a brapi segue como reserva.";

/**
 * Consulta o MT5 a cada tick (5 s) enquanto o pregão está aberto (ADR-0010). Snapshots repetidos
 * (mesmo horário) são no-op no banco. Para o /health, registra só as mudanças de estado.
 */
export class RealtimeCollector {
  private lastState: "up" | "down" | null = null;

  constructor(private readonly deps: RealtimeCollectorDeps) {}

  async tick(now: Date): Promise<RealtimeTickOutcome> {
    const clock = marketClock(now, this.deps.calendar);
    if (!clock.configured || (clock.status !== "ABERTO" && clock.status !== "CALL_FECHAMENTO")) return { kind: "idle" };

    const result = await this.deps.provider.getQuotes(this.deps.symbols);
    if (!result.ok) {
      await this.transition("down", now, result.error.code);
      return { kind: "failed", code: result.error.code };
    }
    let inserted = 0;
    for (const quote of result.quotes) {
      if ((await this.deps.saveQuote(quote)).inserted) inserted += 1;
    }
    await this.transition("up", now);
    return { kind: "collected", inserted };
  }

  private async transition(state: "up" | "down", now: Date, code?: ProviderError["code"]): Promise<void> {
    if (state === this.lastState) return;
    this.lastState = state;
    if (state === "down") this.deps.log.warn({ code }, DOWN_MESSAGE);
    else this.deps.log.info({}, "MT5 conectado: cotações a cada 5 s durante o pregão");
    await this.deps.recordRun({ status: state === "up" ? "succeeded" : "failed", startedAt: now, finishedAt: now, error: state === "up" ? null : DOWN_MESSAGE });
  }
}
