import type { BarRangeDto, BarsQuery, BarsResponse } from "@bbdc/contracts";
import {
  aggregateBars,
  assetOf,
  B3_CALENDAR,
  barBucketStart,
  classifyFreshness,
  estimateTurnover,
  computeDayResult,
  marketOf,
  MT5_SOURCE,
  percentChange,
  referenceRolledOver,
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
  sessionDeals(symbol: string, market: MarketSegment, sessionDate: string): Promise<number | null>;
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
    // Fechamento anterior = preço de referência da B3, o do LOTE PADRÃO também para o fracionário (a corretora e o MT5
    // calculam a variação do BBDC3F contra ele; ticket 40). Nunca o último negócio do fracionário no pregão anterior.
    port.lastCloseBefore(assetOf(query.symbol), "LOTE_PADRAO", new Date(sessionStart)),
    // Pregão inteiro (não só o último candle): base do resumo do dia, também nas consultas incrementais (`since`).
    port.listBars(query.symbol, market, new Date(sessionStart), new Date(last.getTime() + 60_000)),
    port.listTransactions(),
    port.latestEligibleQuote(query.symbol, market, { excludeSources: NOT_CHART_SOURCES }),
  ]);
  const bars = aggregateBars(stored.bars, query.timeframe).map((b) => ({ ...b, start: b.start.toISOString() }));
  // Mesma agregação diária do gráfico (1D): abertura do 1º candle, máxima/mínima do pregão, fechamento do último.
  const day = aggregateBars(today.bars, "1D").at(-1);
  // Como a corretora (prints de 10/11/2026), depois das 21:50 o fechamento do dia do LOTE PADRÃO vira a referência do
  // pregão seguinte: variação 0,00% no BBDC3 e o fracionário contra ele. O resumo do dia guarda o anterior real.
  const rolled = day !== undefined && referenceRolledOver(saoPauloDate(day.start), now);
  const deals = day ? await port.sessionDeals(query.symbol, market, saoPauloDate(day.start)) : null;
  const reference = rolled ? await port.lastCloseBefore(assetOf(query.symbol), "LOTE_PADRAO", new Date(sessionStart + DAY_MS)) : previousClose;
  const quote = day
    ? {
        last: day.close,
        previousClose: reference,
        changePct: reference ? percentChange(reference, day.close) : null,
        lastTrade: lastTradeOf(trade, now, calendar),
        session: {
          date: saoPauloDate(day.start),
          previousClose,
          deals: deals === null ? null : String(deals),
          open: day.open,
          high: day.high,
          low: day.low,
          close: day.close,
          volume: day.volume,
          turnoverEstimate: estimateTurnover(today.bars),
        },
      }
    : null;
  const position = await positionOf(port, assetOf(query.symbol), transactions);
  return { ...base, source: (stored.source && SOURCES[stored.source]) ?? null, bars, lastBarAt: last.toISOString(), quote, position };
}

/**
 * Linha da posição (quantidade, base e resultado do dia), igual nas duas séries do gráfico (pedido do investidor em
 * 10/11/2026, ticket 35) e sempre pelo preço do LOTE PADRÃO do ativo: nunca pelo do fracionário (ADR-0006 §4).
 * A posição soma o que foi comprado no lote e no fracionário (`asset` = o símbolo sem o "F").
 */
async function positionOf(port: BarsReadPort, asset: string, transactions: Transaction[]): Promise<BarsResponse["position"]> {
  const market: MarketSegment = "LOTE_PADRAO";
  const last = await port.latestBarStart(asset, market);
  if (!last) return null;
  const sessionStart = barBucketStart(last, "1D");
  const [today, previousClose] = await Promise.all([port.listBars(asset, market, last, new Date(last.getTime() + 60_000)), port.lastCloseBefore(asset, market, sessionStart)]);
  const price = today.bars.at(-1)?.close;
  if (!price) return null;
  const sessionDate = saoPauloDate(sessionStart);
  const day = computeDayResult({ transactions, symbol: asset, sessionDate, price, previousClose });
  return day && { quantity: day.quantity, reference: day.reference, dayResult: day.dayResult, dayPct: day.dayPct, sessionDate };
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
