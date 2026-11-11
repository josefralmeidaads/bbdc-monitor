import type { SaveBarsInput, SaveSessionDealsInput } from "@bbdc/database";
import { marketOf, type B3Calendar, type MarketSegment, type ProviderError } from "@bbdc/domain";
import type { BarsResult } from "./mt5-provider.js";
import { isReadingWindow, type CollectorLog } from "./realtime-collector.js";

/** Porta de leitura de barras; o `Mt5Provider` a satisfaz. */
export interface BarSource {
  getBars(symbol: string, from: Date, to: Date): Promise<BarsResult>;
}

export interface BarCollectorDeps {
  source: BarSource;
  calendar: B3Calendar;
  symbols: readonly string[];
  latestBarStart(symbol: string, market: MarketSegment): Promise<Date | null>;
  saveBars(input: SaveBarsInput): Promise<number>;
  /** Negócios do pregão (ticket 42): a “Qtd. Negociada” da corretora, do `session_deals` do MT5. */
  saveSessionDeals(input: SaveSessionDealsInput): Promise<void>;
  log: CollectorLog;
}

export type BarTickOutcome = { kind: "saved"; bars: number } | { kind: "failed"; code: ProviderError["code"] } | { kind: "idle" };

/** 1ª carga: uma semana de M1 (cobre feriado emendado). Depois, 2 min de sobreposição regravam a barra corrente. */
const BACKFILL_MS = 7 * 86_400_000;
const OVERLAP_MS = 2 * 60_000;

/**
 * Copia as barras M1 do MT5 para o banco (ADR-0011): na 1ª execução sempre (preenche o histórico mesmo à noite)
 * e depois só na janela de leitura do pregão. Falha da ponte é aviso no log, nunca derruba o worker.
 */
export class BarCollector {
  private ranOnce = false;

  constructor(private readonly deps: BarCollectorDeps) {}

  async tick(now: Date): Promise<BarTickOutcome> {
    if (this.ranOnce && !isReadingWindow(now, this.deps.calendar)) return { kind: "idle" };
    this.ranOnce = true;
    let saved = 0;
    for (const symbol of this.deps.symbols) {
      const market = marketOf(symbol);
      const last = await this.deps.latestBarStart(symbol, market);
      const from = last ? new Date(last.getTime() - OVERLAP_MS) : new Date(now.getTime() - BACKFILL_MS);
      const result = await this.deps.source.getBars(symbol, from, new Date(now.getTime() + 60_000));
      if (!result.ok) {
        this.deps.log.warn({ symbol, code: result.error.code }, "barras do MT5 indisponíveis; o gráfico segue com o histórico gravado");
        this.ranOnce = false; // tenta a carga inicial de novo quando a ponte voltar
        return { kind: "failed", code: result.error.code };
      }
      saved += await this.deps.saveBars({ symbol, market, source: "MT5", bars: result.bars, receivedAt: now });
      if (result.session) await this.deps.saveSessionDeals({ symbol, market, source: "MT5", sessionDate: result.session.date, deals: result.session.deals, receivedAt: now });
    }
    return { kind: "saved", bars: saved };
  }
}
