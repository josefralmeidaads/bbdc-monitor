import { Decimal } from "./decimal.js";
import { closingCallStart, marketClock, sessionOpen, type B3Calendar } from "./market-calendar.js";
import type { DecimalString } from "./decimal.js";
import type { MarketSegment } from "./market-data.js";
import type { PriceBar } from "./price-bars.js";
import { SAO_PAULO_OFFSET_MS } from "./symbols.js";

// Qualidade dos dados de mercado (missão Trust & XP Parity, 11/11/2026). O inspetor só LÊ uma série de candles M1 e
// relata o que encontrou, com o candle exato; nunca corrige, remove ou reordena valores (os originais ficam intactos).

export type BarIssueCode =
  | "DUPLICADO"
  | "FORA_DE_ORDEM"
  | "INICIO_DESALINHADO"
  | "PRECO_INVALIDO"
  | "OHLC_INCOERENTE"
  | "VOLUME_INVALIDO"
  | "VOLUME_FORA_DO_LOTE"
  | "DIA_SEM_PREGAO"
  | "FORA_DO_PREGAO"
  | "CALENDARIO_NAO_CONFIGURADO"
  | "ULTIMO_NEGOCIO_FORA_DO_CANDLE"
  | "COBERTURA_INCOMPLETA";

export interface BarIssue {
  code: BarIssueCode;
  /** Candle no relógio de São Paulo, “AAAA-MM-DD HH:MM”. */
  at: string;
  detail: string;
}

export interface InspectBarsOptions {
  market: MarketSegment;
  calendar: B3Calendar;
  /** Último negócio conhecido (ex.: `/tick` do MT5): precisa caber na faixa do candle do minuto dele, se ele já existir. */
  lastTrade?: { price: DecimalString; marketTimestamp: Date } | null;
  /**
   * Com `now`, a série é tratada como pregões INTEIROS e a cobertura de cada um é conferida (o fim de um pregão ainda
   * aberto não é cobrado). Sem `now` (trecho de série, ex.: janela incremental), a cobertura não é julgada.
   */
  now?: Date;
}

export interface SessionCoverage {
  session: string;
  /** Primeiro e último candle do pregão, “HH:MM” de São Paulo. */
  first: string;
  last: string;
  bars: number;
}

export interface BarsSummary {
  bars: number;
  /** Pregões (datas de São Paulo) presentes, em ordem. */
  sessions: string[];
  /** Minutos sem candle entre dois candles do MESMO pregão: falta de negócio (liquidez), não erro. */
  minutesWithoutTrades: number;
  longestGapMinutes: number;
  coverage: SessionCoverage[];
}

export interface BarsInspection {
  issues: BarIssue[];
  summary: BarsSummary;
}

/**
 * Suspeita de lacuna de coleta: 1º candle mais de 30 min depois da abertura, ou (pregão encerrado) último candle mais de
 * 30 min antes do call. Nos pregões normais de 04–11/11/2026 o 1º candle veio até 11 min depois da abertura; em 03/11
 * a coleta começou às 11:09. Não distingue “coleta parada” de “ninguém negociou”: é aviso para conferir, não correção.
 */
const COVERAGE_TOLERANCE_MS = 30 * 60_000;

/** Lote padrão negocia em múltiplos de 100 ações (3.060 candles reais de 03–11/11/2026, nenhuma exceção). */
const STANDARD_LOT = 100;

const label = (start: Date) => new Date(start.getTime() + SAO_PAULO_OFFSET_MS).toISOString().slice(0, 16).replace("T", " ");

function valueIssues(bar: PriceBar, market: MarketSegment): Array<Omit<BarIssue, "at">> {
  const issues: Array<Omit<BarIssue, "at">> = [];
  const open = new Decimal(bar.open);
  const high = new Decimal(bar.high);
  const low = new Decimal(bar.low);
  const close = new Decimal(bar.close);
  if ([open, high, low, close].some((p) => !p.isFinite() || p.lte(0))) {
    issues.push({ code: "PRECO_INVALIDO", detail: `O ${bar.open} · M ${bar.high} · m ${bar.low} · F ${bar.close}` });
  } else if (high.lt(Decimal.max(open, close, low)) || low.gt(Decimal.min(open, close, high))) {
    issues.push({ code: "OHLC_INCOERENTE", detail: `máxima ${bar.high} / mínima ${bar.low} não contêm abertura ${bar.open} e fechamento ${bar.close}` });
  }
  const volume = new Decimal(bar.volume);
  if (volume.isNeg() || !volume.isInteger()) issues.push({ code: "VOLUME_INVALIDO", detail: `volume ${bar.volume} (ações são inteiras e não negativas)` });
  else if (market === "LOTE_PADRAO" && !volume.mod(STANDARD_LOT).isZero()) issues.push({ code: "VOLUME_FORA_DO_LOTE", detail: `volume ${bar.volume} não é múltiplo de ${STANDARD_LOT} (unidade errada ou série do fracionário?)` });
  return issues;
}

/** Inspeciona candles M1 na ordem em que chegaram. */
export function inspectBars(bars: readonly PriceBar[], { market, calendar, lastTrade = null, now }: InspectBarsOptions): BarsInspection {
  const issues: BarIssue[] = [];
  const seen = new Set<number>();
  const sessions = new Set<string>();
  let previous: number | null = null;
  let calendarMissing = false;
  let minutesWithoutTrades = 0;
  let longestGapMinutes = 0;
  for (const bar of bars) {
    const start = bar.start.getTime();
    const at = label(bar.start);
    if (seen.has(start)) issues.push({ code: "DUPLICADO", at, detail: "mesmo início de candle mais de uma vez" });
    else if (previous !== null && start < previous) issues.push({ code: "FORA_DE_ORDEM", at, detail: `veio depois de ${label(new Date(previous))}` });
    else if (previous !== null && label(new Date(previous)).slice(0, 10) === at.slice(0, 10)) {
      const gap = Math.round((start - previous) / 60_000) - 1;
      minutesWithoutTrades += Math.max(0, gap);
      longestGapMinutes = Math.max(longestGapMinutes, gap);
    }
    if (start % 60_000 !== 0) issues.push({ code: "INICIO_DESALINHADO", at, detail: `início ${bar.start.toISOString()} fora do minuto cheio` });
    for (const issue of valueIssues(bar, market)) issues.push({ ...issue, at });

    const clock = marketClock(bar.start, calendar);
    if (!clock.configured) {
      if (!calendarMissing) issues.push({ code: "CALENDARIO_NAO_CONFIGURADO", at, detail: "dia fora do calendário B3 cadastrado: pregão não verificável" });
      calendarMissing = true;
    } else if (clock.status === "SEM_PREGAO") issues.push({ code: "DIA_SEM_PREGAO", at, detail: "fim de semana ou feriado da B3" });
    else if (clock.status !== "ABERTO" && clock.status !== "CALL_FECHAMENTO") issues.push({ code: "FORA_DO_PREGAO", at, detail: `fora do horário de negociação (${clock.status})` });

    sessions.add(at.slice(0, 10));
    seen.add(start);
    previous = previous === null ? start : Math.max(previous, start);
  }

  if (lastTrade) {
    const minute = lastTrade.marketTimestamp.getTime() - (lastTrade.marketTimestamp.getTime() % 60_000);
    const own = bars.find((b) => b.start.getTime() === minute);
    const price = new Decimal(lastTrade.price);
    if (own && (price.gt(own.high) || price.lt(own.low))) {
      issues.push({ code: "ULTIMO_NEGOCIO_FORA_DO_CANDLE", at: label(own.start), detail: `negócio ${lastTrade.price} fora de mínima ${own.low} – máxima ${own.high}` });
    }
  }

  const coverage = coverageOf(bars);
  for (const day of now === undefined ? [] : coverage) {
    const open = sessionOpen(day.session, calendar);
    const call = closingCallStart(day.session, calendar);
    if (!open || !call) continue; // dia sem pregão ou fora do calendário: já acusado acima
    if (day.firstStart - open.getTime() > COVERAGE_TOLERANCE_MS) {
      issues.push({ code: "COBERTURA_INCOMPLETA", at: `${day.session} ${day.first}`, detail: `1º candle às ${day.first}: pregão abriu às ${label(open).slice(11)} (lacuna de coleta ou sem negócio — conferir com o MT5)` });
    }
    const closed = now !== undefined && now.getTime() >= call.getTime();
    if (closed && call.getTime() - day.lastStart > COVERAGE_TOLERANCE_MS) {
      issues.push({ code: "COBERTURA_INCOMPLETA", at: `${day.session} ${day.last}`, detail: `último candle às ${day.last}: o call começou às ${label(call).slice(11)} (lacuna de coleta — conferir com o MT5)` });
    }
  }

  return {
    issues,
    summary: { bars: bars.length, sessions: [...sessions].sort(), minutesWithoutTrades, longestGapMinutes, coverage: coverage.map(({ session, first, last, bars: n }) => ({ session, first, last, bars: n })) },
  };
}

function coverageOf(bars: readonly PriceBar[]): Array<SessionCoverage & { firstStart: number; lastStart: number }> {
  const byDay = new Map<string, SessionCoverage & { firstStart: number; lastStart: number }>();
  for (const bar of bars) {
    const start = bar.start.getTime();
    const at = label(bar.start);
    const day = byDay.get(at.slice(0, 10));
    if (!day) byDay.set(at.slice(0, 10), { session: at.slice(0, 10), first: at.slice(11), last: at.slice(11), bars: 1, firstStart: start, lastStart: start });
    else {
      day.bars += 1;
      if (start < day.firstStart) Object.assign(day, { firstStart: start, first: at.slice(11) });
      if (start > day.lastStart) Object.assign(day, { lastStart: start, last: at.slice(11) });
    }
  }
  return [...byDay.values()].sort((a, b) => a.firstStart - b.firstStart);
}
