import type { JobRunRecord, SaveQuoteResult } from "@bbdc/database";
import { lastClosedSession, marketClock, type B3Calendar, type MarketDataProvider, type NormalizedQuote, type ProviderError } from "@bbdc/domain";

export interface CollectorLog {
  info(obj: object, msg: string): void;
  warn(obj: object, msg: string): void;
  error(obj: object, msg: string): void;
}

export interface RealtimeCollectorDeps {
  provider: MarketDataProvider;
  calendar: B3Calendar;
  symbols: readonly string[];
  saveQuote(quote: NormalizedQuote): Promise<SaveQuoteResult>;
  recordRun(run: JobRunRecord): Promise<void>;
  log: CollectorLog;
}

export type RealtimeTickOutcome = { kind: "collected"; inserted: number } | { kind: "failed"; code: ProviderError["code"] } | { kind: "idle" };

/** O leilão de fechamento da B3 é publicado depois do fim do call (visto em 09/11/2026: tick às 18:06:14). */
const POST_CLOSE_WINDOW_MS = 30 * 60_000;

/** Pregão aberto, call de fechamento ou até 30 min depois do fechamento do próprio dia (MT5 e barras). */
export function isReadingWindow(now: Date, calendar: B3Calendar): boolean {
  const clock = marketClock(now, calendar);
  if (!clock.configured) return false;
  if (clock.status === "ABERTO" || clock.status === "CALL_FECHAMENTO") return true;
  const session = lastClosedSession(now, calendar);
  return session !== null && session.date === clock.date && now.getTime() - session.close.getTime() <= POST_CLOSE_WINDOW_MS;
}

const DOWN_MESSAGE = "MT5 sem resposta (terminal fechado, deslogado ou ponte desligada): a tela mostra a última cotação gravada.";

/**
 * Consulta o MT5 a cada tick (2 s) enquanto o pregão está aberto (ADR-0010). Snapshots repetidos
 * (mesmo horário) são no-op no banco. Para o /health, registra só as mudanças de estado.
 */
export class RealtimeCollector {
  private lastState: "up" | "down" | null = null;

  constructor(private readonly deps: RealtimeCollectorDeps) {}

  async tick(now: Date): Promise<RealtimeTickOutcome> {
    if (!isReadingWindow(now, this.deps.calendar)) return { kind: "idle" };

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
    else this.deps.log.info({}, "MT5 conectado: cotações a cada 2 s durante o pregão");
    await this.deps.recordRun({ status: state === "up" ? "succeeded" : "failed", startedAt: now, finishedAt: now, error: state === "up" ? null : DOWN_MESSAGE });
  }
}
