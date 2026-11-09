import type { JobRunRecord, SaveQuoteResult } from "@bbdc/database";
import { collectionSlot, marketClock, type B3Calendar, type MarketDataProvider, type NormalizedQuote, type ProviderError } from "@bbdc/domain";

export interface CollectorLog {
  info(obj: object, msg: string): void;
  warn(obj: object, msg: string): void;
  error(obj: object, msg: string): void;
}

export interface QuoteCollectorDeps {
  /** `null` ⇒ `BRAPI_TOKEN` ausente: nada é coletado e o motivo vai para o /health. */
  provider: MarketDataProvider | null;
  calendar: B3Calendar;
  symbols: readonly string[];
  saveQuote(quote: NormalizedQuote): Promise<SaveQuoteResult>;
  recordRun(run: JobRunRecord): Promise<void>;
  sleep?: (ms: number) => Promise<void>;
  clock?: () => Date;
  log: CollectorLog;
}

export type TickOutcome =
  | { kind: "collected"; inserted: number; duplicates: number }
  | { kind: "failed"; code: ProviderError["code"] }
  | { kind: "idle" | "already-collected" | "paused" | "stopped" | "no-token" | "calendar-not-configured" };

/** Spec 040: timeout/5xx ⇒ até 3 tentativas com backoff exponencial + jitter. */
const MAX_ATTEMPTS = 3;
const BACKOFF_BASE_MS = 1_000;
const DEFAULT_RETRY_AFTER_SECONDS = 60;

const brDate = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/**
 * Coleta BBDC3/BBDC3F na brapi uma vez por janela de `collectionSlot` (15 min no pregão + 1 pós-fechamento).
 * O estado (janela atual, pausa do 429, parada do 401) fica em memória: reiniciar o worker repete no máximo
 * uma janela, e a unicidade do snapshot no banco torna a repetição inofensiva.
 */
export class QuoteCollector {
  private lastSlot: string | null = null;
  private pausedUntil: Date | null = null;
  private stopped = false;
  private reportedNoToken = false;
  private reportedUnconfiguredDate: string | null = null;
  private readonly sleep: (ms: number) => Promise<void>;
  private readonly clock: () => Date;

  constructor(private readonly deps: QuoteCollectorDeps) {
    this.sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
    this.clock = deps.clock ?? (() => new Date());
  }

  async tick(now: Date): Promise<TickOutcome> {
    const { provider } = this.deps;
    if (!provider) {
      if (!this.reportedNoToken) await this.fail(now, "BRAPI_TOKEN ausente no .env: coleta de cotações desligada.");
      this.reportedNoToken = true;
      return { kind: "no-token" };
    }
    if (this.stopped) return { kind: "stopped" };

    const clock = marketClock(now, this.deps.calendar);
    if (!clock.configured) {
      if (this.reportedUnconfiguredDate !== clock.date) {
        await this.fail(now, `Calendário B3 não configurado para ${brDate(clock.date)}: coleta parada até cadastrar a grade e os feriados.`);
        this.reportedUnconfiguredDate = clock.date;
      }
      return { kind: "calendar-not-configured" };
    }

    const slot = collectionSlot(now, this.deps.calendar);
    if (!slot) return { kind: "idle" };
    if (slot === this.lastSlot) return { kind: "already-collected" };
    if (this.pausedUntil && now.getTime() < this.pausedUntil.getTime()) return { kind: "paused" };
    this.lastSlot = slot;

    return this.collect(provider, now, slot);
  }

  private async collect(provider: MarketDataProvider, now: Date, slot: string): Promise<TickOutcome> {
    for (let attempt = 1; ; attempt += 1) {
      const result = await provider.getQuotes(this.deps.symbols);
      if (result.ok) {
        let inserted = 0;
        for (const quote of result.quotes) {
          if ((await this.deps.saveQuote(quote)).inserted) inserted += 1;
        }
        const duplicates = result.quotes.length - inserted;
        await this.deps.recordRun({ status: "succeeded", startedAt: now, finishedAt: this.finishedAt(now), error: null });
        this.deps.log.info({ slot, inserted, duplicates, prices: result.quotes.map((q) => `${q.symbol} ${q.price}`) }, "cotações coletadas");
        return { kind: "collected", inserted, duplicates };
      }

      const { error } = result;
      const transient = error.code === "TIMEOUT" || error.code === "UNAVAILABLE";
      if (transient && attempt < MAX_ATTEMPTS) {
        await this.sleep(BACKOFF_BASE_MS * 2 ** (attempt - 1) + Math.floor(Math.random() * 250));
        continue;
      }
      await this.fail(now, this.describe(error, now), { slot, code: error.code });
      return { kind: "failed", code: error.code };
    }
  }

  private describe(error: ProviderError, now: Date): string {
    switch (error.code) {
      case "RATE_LIMITED": {
        const seconds = error.retryAfterSeconds ?? DEFAULT_RETRY_AFTER_SECONDS;
        this.pausedUntil = new Date(now.getTime() + seconds * 1000);
        return `brapi recusou por limite (429): nova tentativa depois de ${seconds} s.`;
      }
      case "UNAUTHORIZED":
        this.stopped = true;
        return "brapi recusou o token (401/403): coleta parada até corrigir BRAPI_TOKEN e reiniciar o worker.";
      case "INVALID_PAYLOAD":
        return "Resposta inesperada da brapi (payload inválido): nada foi gravado nesta janela.";
      case "TIMEOUT":
      case "UNAVAILABLE":
        return `brapi não respondeu (${error.code}) após ${MAX_ATTEMPTS} tentativas; a tela segue com a última cotação gravada.`;
    }
  }

  private async fail(now: Date, message: string, context: object = {}): Promise<void> {
    this.deps.log.warn(context, message);
    await this.deps.recordRun({ status: "failed", startedAt: now, finishedAt: this.finishedAt(now), error: message });
  }

  /** O banco exige `finished_at >= started_at`. */
  private finishedAt(startedAt: Date): Date {
    const end = this.clock();
    return end.getTime() >= startedAt.getTime() ? end : startedAt;
  }
}
