import type { BarRangeDto, BarsQuery, BarsResponse } from "@bbdc/contracts";
import {
  aggregateBars,
  assetOf,
  B3_CALENDAR,
  barBucketStart,
  classifyFreshness,
  computeDayResult,
  marketOf,
  MT5_SOURCE,
  percentChange,
  saoPauloDate,
  toFixed2,
  type B3Calendar,
  type MarketSegment,
  type NormalizedQuote,
  type PriceBar,
  type QuoteSource,
  type QuoteSourceName,
  type Transaction,
} from "@bbdc/domain";

/** Porta mínima de leitura; o `Database` de @bbdc/database a satisfaz estruturalmente. */
export interface BarsReadPort {
  latestBarStart(symbol: string, market: MarketSegment): Promise<Date | null>;
  listBars(symbol: string, market: MarketSegment, from: Date, to: Date): Promise<{ source: QuoteSourceName | null; bars: PriceBar[] }>;
  lastCloseBefore(symbol: string, market: MarketSegment, before: Date): Promise<string | null>;
  listTransactions(): Promise<Transaction[]>;
  latestEligibleQuote(symbol: string, market: MarketSegment, options?: { excludeSources?: readonly QuoteSourceName[] }): Promise<NormalizedQuote | null>;
}

/** O cabeçalho do gráfico só usa o MT5, a mesma fonte das barras (ADR-0011); as outras ficam de fora. */
const NOT_CHART_SOURCES: readonly QuoteSourceName[] = ["BRAPI", "FAKE", "MANUAL", "B3_COTAHIST"];

const DAY_MS = 86_400_000;
/** Dias corridos para trás a partir do pregão da última barra (1D = só esse pregão). */
const RANGE_DAYS: Record<BarRangeDto, number> = { "1D": 1, "5D": 7, "1M": 31, "3M": 92, "6M": 183 };
const SOURCES: Partial<Record<QuoteSourceName, QuoteSource>> = { MT5: MT5_SOURCE };


/** `GET /api/v1/bars` (ADR-0011): M1 do banco agregado no servidor; o período ancora no último pregão gravado. */
export async function getBars(port: BarsReadPort, query: BarsQuery, now: Date, calendar: B3Calendar = B3_CALENDAR): Promise<BarsResponse> {
  const market = marketOf(query.symbol);
  const last = await port.latestBarStart(query.symbol, market);
  const base = { symbol: query.symbol, market, timeframe: query.timeframe, range: query.range, servedAt: now.toISOString() };
  if (!last) return { ...base, source: null, bars: [], lastBarAt: null, quote: null, position: null };

  // 00:00 de São Paulo do pregão da última barra = início do candle diário que a contém.
  const sessionStart = barBucketStart(last, "1D").getTime();
  const rangeStart = sessionStart - (RANGE_DAYS[query.range] - 1) * DAY_MS;
  // `since` (a cada 2 s): só o candle corrente em diante, sem reenviar o histórico inteiro.
  const from = new Date(query.since ? Math.max(rangeStart, barBucketStart(new Date(query.since), query.timeframe).getTime()) : rangeStart);
  const [stored, previousClose, today, transactions, trade] = await Promise.all([
    port.listBars(query.symbol, market, from, new Date(last.getTime() + 60_000)),
    port.lastCloseBefore(query.symbol, market, new Date(sessionStart)),
    port.listBars(query.symbol, market, last, new Date(last.getTime() + 60_000)),
    port.listTransactions(),
    port.latestEligibleQuote(query.symbol, market, { excludeSources: NOT_CHART_SOURCES }),
  ]);
  const bars = aggregateBars(stored.bars, query.timeframe).map((b) => ({ ...b, start: b.start.toISOString() }));
  const lastClose = today.bars.at(-1)?.close ?? null;
  const quote = lastClose
    ? {
        last: lastClose,
        previousClose,
        changePct: previousClose ? percentChange(previousClose, lastClose) : null,
        lastTrade: lastTradeOf(trade, now, calendar),
      }
    : null;
  // Posição na carteira é do ativo (BBDC3), negociada no lote ou no fracionário: o símbolo do gráfico sem o "F".
  const day = lastClose
    ? computeDayResult({ transactions, symbol: assetOf(query.symbol), sessionDate: saoPauloDate(new Date(sessionStart)), price: lastClose, previousClose })
    : null;
  const position = day && { quantity: day.quantity, reference: day.reference, dayResult: day.dayResult, dayPct: day.dayPct };
  return { ...base, source: (stored.source && SOURCES[stored.source]) ?? null, bars, lastBarAt: last.toISOString(), quote, position };
}

/** Procedência do último negócio: horário, idade (nunca negativa) e qualidade pela regra da spec 040, como na Início. */
function lastTradeOf(trade: NormalizedQuote | null, now: Date, calendar: B3Calendar): NonNullable<BarsResponse["quote"]>["lastTrade"] {
  if (!trade?.marketTimestamp) return null;
  return {
    price: toFixed2(trade.price),
    marketTimestamp: trade.marketTimestamp.toISOString(),
    quoteAgeSeconds: Math.max(0, Math.floor((now.getTime() - trade.marketTimestamp.getTime()) / 1000)),
    dataQuality: classifyFreshness({ marketTimestamp: trade.marketTimestamp, declaredDelaySeconds: trade.source.declaredDelaySeconds }, now, calendar),
  };
}
