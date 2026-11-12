import type { BarReconciliationCommit, JobRunRecord, SaveBarsInput, SaveSessionDealsInput } from "@bbdc/database";
import { Decimal, closingCallStart, foldClosingAuction, marketOf, POST_SESSION_SETTLE_MS, saoPauloDate, reconcileBars, saoPauloTime, sessionDayBounds, settledSessions, type B3Calendar, type MarketSegment, type PriceBar, type ProviderError } from "@bbdc/domain";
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
  /** Barras gravadas com `from <= início < to` (conferência pós-pregão). */
  listBars(symbol: string, market: MarketSegment, from: Date, to: Date): Promise<PriceBar[]>;
  /** Pregão (`aaaa-mm-dd`) da última conferência bem-sucedida, do `job_runs`; `null` se nunca houve. */
  lastReconciledSession(): Promise<string | null>;
  recordReconciliation(run: JobRunRecord): Promise<void>;
  /** Conferência concluída: registro (com antes/depois de cada candle corrigido) + regravação numa transação só. */
  commitReconciliation(input: BarReconciliationCommit): Promise<void>;
  log: CollectorLog;
}

export type BarTickOutcome = { kind: "saved"; bars: number } | { kind: "failed"; code: ProviderError["code"] } | { kind: "idle" };

export type ReconcileOutcome =
  | { kind: "idle" }
  | { kind: "reconciled"; sessionDate: string; missing: number; changed: number; extra: number }
  | { kind: "failed"; sessionDate: string; code: ProviderError["code"] | "NO_BARS" | "PERSIST_FAILED" };

/** Minutos de um ativo no relatório da conferência (horário de São Paulo, `HH:mm`). */
export interface SymbolReconciliation {
  symbol: string;
  market: MarketSegment;
  mt5Bars: number;
  storedBars: number;
  missing: string[];
  changed: string[];
  extra: string[];
  /** Leilão guardado separado (18:05) que o MT5 somou na última barra: equivalente, não regravado. */
  auctionFolded: string[];
  written: number;
  /** Candles divergentes regravados: o valor do banco (antes) e o do MT5 (depois), e quais campos mudaram. */
  corrections: CandleCorrection[];
}

type Ohlcv = Pick<PriceBar, "open" | "high" | "low" | "close" | "volume">;
export interface CandleCorrection {
  at: string;
  fields: Array<keyof Ohlcv>;
  before: Ohlcv;
  after: Ohlcv;
}
const OHLCV_FIELDS: Array<keyof Ohlcv> = ["open", "high", "low", "close", "volume"];
const ohlcvOf = ({ open, high, low, close, volume }: PriceBar): Ohlcv => ({ open, high, low, close, volume });

/** 1ª carga: uma semana de M1 (cobre feriado emendado). Depois, 2 min de sobreposição regravam a barra corrente. */
const BACKFILL_MS = 7 * 86_400_000;
const OVERLAP_MS = 2 * 60_000;
/** Do call em diante, a leitura começa 30 min antes dele: a última barra do pregão vem junto com o leilão (ticket 43). */
const AUCTION_LOOKBACK_MS = 30 * 60_000;
const RECONCILE_RETRY_MS = 10 * 60_000;
/** PC desligado por vários pregões: confere no máximo os 5 mais novos (sem histórico de conferência, só o último). */
const MAX_CATCH_UP_SESSIONS = 5;

/**
 * Copia as barras M1 do MT5 para o banco (ADR-0011): na 1ª execução sempre (preenche o histórico mesmo à noite)
 * e depois só na janela de leitura do pregão. Falha da ponte é aviso no log, nunca derruba o worker.
 */
export class BarCollector {
  private ranOnce = false;
  /** Cache do `job_runs`: `undefined` = ainda não consultado. */
  private reconciledSession: string | null | undefined;
  private reconcileRetryAt = 0;
  /** Pregão cuja falha já foi registrada (não repete a linha no `job_runs` a cada nova tentativa). */
  private failureRecordedFor: string | null = null;

  constructor(private readonly deps: BarCollectorDeps) {}

  async tick(now: Date): Promise<BarTickOutcome> {
    if (this.ranOnce && !isReadingWindow(now, this.deps.calendar)) return { kind: "idle" };
    this.ranOnce = true;
    let saved = 0;
    for (const symbol of this.deps.symbols) {
      const market = marketOf(symbol);
      const last = await this.deps.latestBarStart(symbol, market);
      const result = await this.deps.source.getBars(symbol, this.readFrom(now, last), new Date(now.getTime() + 60_000));
      if (!result.ok) {
        this.deps.log.warn({ symbol, code: result.error.code }, "barras do MT5 indisponíveis; o gráfico segue com o histórico gravado");
        this.ranOnce = false; // tenta a carga inicial de novo quando a ponte voltar
        return { kind: "failed", code: result.error.code };
      }
      // Ticket 43: ao vivo o MT5 entrega o leilão num candle próprio (18:05); o banco guarda como o Home Broker (na 17:54).
      saved += await this.deps.saveBars({ symbol, market, source: "MT5", bars: foldClosingAuction(result.bars, this.deps.calendar), receivedAt: now });
      if (result.session) await this.deps.saveSessionDeals({ symbol, market, source: "MT5", sessionDate: result.session.date, deals: result.session.deals, receivedAt: now });
    }
    return { kind: "saved", bars: saved };
  }

  private readFrom(now: Date, last: Date | null): Date {
    if (!last) return new Date(now.getTime() - BACKFILL_MS);
    const from = last.getTime() - OVERLAP_MS;
    const call = closingCallStart(saoPauloDate(now), this.deps.calendar);
    return new Date(call && now.getTime() >= call.getTime() ? Math.min(from, call.getTime() - AUCTION_LOOKBACK_MS) : from);
  }

  /**
   * Conferência pós-pregão (bloco 0): o coletor só revisita 2 min, então um minuto que o MT5 publique atrasado
   * (ou regrave) ficaria errado para sempre. Uma vez por pregão, depois de fechamento + 30 min (ou na próxima
   * subida do worker, alcançando os pregões perdidos), relê o dia inteiro, regrava só o que falta ou mudou e
   * registra MT5 × banco no `job_runs`.
   */
  async reconcileIfDue(now: Date): Promise<ReconcileOutcome> {
    if (this.reconciledSession === undefined) this.reconciledSession = await this.deps.lastReconciledSession();
    const after = this.reconciledSession;
    const due = settledSessions(now, this.deps.calendar, { settleMs: POST_SESSION_SETTLE_MS, after, limit: after === null ? 1 : MAX_CATCH_UP_SESSIONS });
    if (due.length === 0 || now.getTime() < this.reconcileRetryAt) return { kind: "idle" };
    let outcome: ReconcileOutcome = { kind: "idle" };
    for (const session of due) {
      outcome = await this.reconcileSession(now, session.date);
      if (outcome.kind === "failed") break;
    }
    return outcome;
  }

  private async reconcileSession(now: Date, sessionDate: string): Promise<ReconcileOutcome> {
    const { from, to } = sessionDayBounds(sessionDate);
    // Lê os dois ativos antes de gravar: falha em um não deixa conferência pela metade.
    const fetched: Array<{ symbol: string; market: MarketSegment; bars: PriceBar[] }> = [];
    for (const symbol of this.deps.symbols) {
      const result = await this.deps.source.getBars(symbol, from, to);
      if (!result.ok) return this.reconcileFailed(now, sessionDate, result.error.code, `MT5 sem resposta (${result.error.code})`);
      if (result.bars.length === 0) return this.reconcileFailed(now, sessionDate, "NO_BARS", `o MT5 não devolveu nenhuma barra de ${symbol} (histórico não carregado?)`);
      fetched.push({ symbol, market: marketOf(symbol), bars: foldClosingAuction(result.bars, this.deps.calendar) });
    }
    const symbols: SymbolReconciliation[] = [];
    const writes: SaveBarsInput[] = [];
    for (const { symbol, market, bars } of fetched) {
      const report = reconcileBars(await this.deps.listBars(symbol, market, from, to), bars);
      if (report.toWrite.length > 0) writes.push({ symbol, market, source: "MT5", bars: report.toWrite, receivedAt: now });
      symbols.push({
        symbol,
        market,
        mt5Bars: report.providerBars,
        storedBars: report.storedBars,
        missing: report.missing.map(saoPauloTime),
        changed: report.changed.map(saoPauloTime),
        extra: report.extra.map(saoPauloTime),
        auctionFolded: report.auctionFolded.map(saoPauloTime),
        written: report.toWrite.length,
        corrections: report.corrections.map(({ start, before, after }) => ({
          at: saoPauloTime(start),
          fields: OHLCV_FIELDS.filter((field) => !new Decimal(before[field]).eq(after[field])),
          before: ohlcvOf(before),
          after: ohlcvOf(after),
        })),
      });
    }
    // P1 (missão de consolidação): registro com o antes/depois e regravação juntos; falha ⇒ nada muda e tenta de novo.
    const run: JobRunRecord = { status: "succeeded", startedAt: now, finishedAt: now, error: null, details: { sessionDate, source: "MT5", symbols } };
    try {
      await this.deps.commitReconciliation({ run, writes });
    } catch {
      return this.reconcileFailed(now, sessionDate, "PERSIST_FAILED", "a conferência não foi gravada (banco indisponível?) e nenhum candle foi regravado");
    }
    this.reconciledSession = sessionDate;
    const sum = (pick: (s: SymbolReconciliation) => string[]) => symbols.reduce((n, s) => n + pick(s).length, 0);
    const outcome = { kind: "reconciled" as const, sessionDate, missing: sum((s) => s.missing), changed: sum((s) => s.changed), extra: sum((s) => s.extra) };
    // Ticket 43: o banco grava o leilão somado; separado aqui = dado antigo/restaurado. Nunca apagado sozinho: acusar.
    if (sum((s) => s.auctionFolded) > 0) this.deps.log.warn({ sessionDate }, "leilão de fechamento separado no banco (dado antigo): corrija com pnpm bars:fold-auction");
    const counts = symbols.map(({ symbol, mt5Bars, storedBars }) => ({ symbol, mt5Bars, storedBars }));
    if (outcome.missing + outcome.changed + outcome.extra === 0) this.deps.log.info({ sessionDate, counts }, "barras do pregão conferidas com o MT5: banco igual");
    else this.deps.log.warn({ sessionDate, missing: outcome.missing, changed: outcome.changed, extra: outcome.extra }, "barras do pregão conferidas com o MT5: faltantes e divergentes regravadas com o valor do MT5; minutos só do banco acusados, não apagados (minutos no job_runs)");
    return outcome;
  }

  private async reconcileFailed(now: Date, sessionDate: string, code: ProviderError["code"] | "NO_BARS" | "PERSIST_FAILED", reason: string): Promise<ReconcileOutcome> {
    this.reconcileRetryAt = now.getTime() + RECONCILE_RETRY_MS;
    if (this.failureRecordedFor !== sessionDate) {
      this.failureRecordedFor = sessionDate;
      const [year, month, day] = sessionDate.split("-");
      const error = `Conferência das barras de ${day}/${month}/${year} não feita: ${reason}. Nova tentativa em 10 min.`;
      this.deps.log.warn({ sessionDate, code }, error);
      // Com o banco fora, nem a falha consegue ser registrada: fica no log, e o worker segue (nova tentativa em 10 min).
      await this.deps.recordReconciliation({ status: "failed", startedAt: now, finishedAt: now, error, details: { sessionDate } }).catch(() => undefined);
    }
    return { kind: "failed", sessionDate, code };
  }
}
