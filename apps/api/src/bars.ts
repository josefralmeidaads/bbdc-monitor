import type { BarRangeDto, BarsQuery, BarsResponse } from "@bbdc/contracts";
import { aggregateBars, barBucketStart, computeDayResult, Decimal, MT5_SOURCE, toFixed2, type MarketSegment, type PriceBar, type QuoteSource, type QuoteSourceName, type Transaction } from "@bbdc/domain";

/** Porta mínima de leitura; o `Database` de @bbdc/database a satisfaz estruturalmente. */
export interface BarsReadPort {
  latestBarStart(symbol: string, market: MarketSegment): Promise<Date | null>;
  listBars(symbol: string, market: MarketSegment, from: Date, to: Date): Promise<{ source: QuoteSourceName | null; bars: PriceBar[] }>;
  lastCloseBefore(symbol: string, market: MarketSegment, before: Date): Promise<string | null>;
  listTransactions(): Promise<Transaction[]>;
}

const DAY_MS = 86_400_000;
const SAO_PAULO_OFFSET_MS = -3 * 3_600_000;
/** Dias corridos para trás a partir do pregão da última barra (1D = só esse pregão). */
const RANGE_DAYS: Record<BarRangeDto, number> = { "1D": 1, "5D": 7, "1M": 31, "3M": 92, "6M": 183 };
const SOURCES: Partial<Record<QuoteSourceName, QuoteSource>> = { MT5: MT5_SOURCE };

/** 00:00 de São Paulo do dia de `at` (UTC−3 fixo, igual ao calendário B3). */
function startOfSaoPauloDay(at: Date): number {
  const local = at.getTime() + SAO_PAULO_OFFSET_MS;
  return local - (local % DAY_MS) - SAO_PAULO_OFFSET_MS;
}

/** `GET /api/v1/bars` (ADR-0011): M1 do banco agregado no servidor; o período ancora no último pregão gravado. */
export async function getBars(port: BarsReadPort, query: BarsQuery, now: Date): Promise<BarsResponse> {
  const market: MarketSegment = query.symbol.endsWith("F") ? "FRACIONARIO" : "LOTE_PADRAO";
  const last = await port.latestBarStart(query.symbol, market);
  const base = { symbol: query.symbol, market, timeframe: query.timeframe, range: query.range, servedAt: now.toISOString() };
  if (!last) return { ...base, source: null, bars: [], lastBarAt: null, quote: null, position: null };

  const rangeStart = startOfSaoPauloDay(last) - (RANGE_DAYS[query.range] - 1) * DAY_MS;
  // `since` (a cada 2 s): só o candle corrente em diante, sem reenviar o histórico inteiro.
  const from = new Date(query.since ? Math.max(rangeStart, barBucketStart(new Date(query.since), query.timeframe).getTime()) : rangeStart);
  const sessionStart = startOfSaoPauloDay(last);
  const [stored, previousClose, today, transactions] = await Promise.all([
    port.listBars(query.symbol, market, from, new Date(last.getTime() + 60_000)),
    port.lastCloseBefore(query.symbol, market, new Date(sessionStart)),
    port.listBars(query.symbol, market, last, new Date(last.getTime() + 60_000)),
    port.listTransactions(),
  ]);
  const bars = aggregateBars(stored.bars, query.timeframe).map((b) => ({ ...b, start: b.start.toISOString() }));
  const lastClose = today.bars.at(-1)?.close ?? null;
  const quote = lastClose
    ? {
        last: lastClose,
        previousClose,
        changePct: previousClose ? toFixed2(new Decimal(lastClose).minus(previousClose).div(previousClose).times(100)) : null,
      }
    : null;
  // Posição na carteira é do ativo (BBDC3), negociada no lote ou no fracionário: o símbolo do gráfico sem o "F".
  const sessionDate = new Date(sessionStart + SAO_PAULO_OFFSET_MS).toISOString().slice(0, 10);
  const day = lastClose ? computeDayResult({ transactions, symbol: query.symbol.replace(/F$/, ""), sessionDate, price: lastClose, previousClose }) : null;
  const position = day && { quantity: day.quantity, reference: day.reference, dayResult: day.dayResult, dayPct: day.dayPct };
  return { ...base, source: (stored.source && SOURCES[stored.source]) ?? null, bars, lastBarAt: last.toISOString(), quote, position };
}
