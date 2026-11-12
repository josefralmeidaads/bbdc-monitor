// Regras puras do domínio (sem ORM, sem I/O). Dinheiro sempre em decimal.js (DR-01).
export { Decimal, toFixed2, type DecimalString } from "./decimal.js";
export {
  MANUAL_SOURCE,
  parseManualQuote,
  type ManualQuoteError,
  type ManualQuoteInput,
  type ManualQuoteResult,
} from "./manual-quote.js";
export type {
  MarketDataProvider,
  MarketSegment,
  NormalizedQuote,
  ProviderError,
  ProviderResult,
  QuoteSource,
  QuoteSourceName,
} from "./market-data.js";
export { MT5_SOURCE } from "./market-data.js";
export { B3_CALENDAR } from "./b3-calendar.js";
export { classifyFreshness, type DataQuality, type FreshnessInput } from "./freshness.js";
export { assetOf, marketOf, percentChange, referenceRolledOver, SAO_PAULO_OFFSET_MS, saoPauloDate } from "./symbols.js";
export { computeDayResult, type DayResult, type DayResultInput } from "./day-result.js";
export { aggregateBars, barBucketStart, estimateTurnover, mergeBars, type BarTimeframe, type PriceBar } from "./price-bars.js";
export { alignCandles, type AlignmentVerdict, type CandleAlignment, type CandleObservation } from "./candle-alignment.js";
export { inspectBars, type BarIssue, type BarIssueCode, type BarsInspection, type BarsSummary, type InspectBarsOptions } from "./market-data-quality.js";
export { foldClosingAuction, planAuctionFold, planConflicts, type AuctionFoldPlan } from "./closing-auction.js";
export { reconcileBars, type BarReconciliation } from "./bar-reconciliation.js";
export {
  closingCallStart,
  lastClosedSession,
  marketClock,
  POST_SESSION_SETTLE_MS,
  saoPauloTime,
  sessionDayBounds,
  settledSessions,
  type B3Calendar,
  type ClosedSession,
  type MarketClock,
  type MarketStatus,
  type SettledSessionsOptions,
  type TradingHours,
} from "./market-calendar.js";
export {
  cashEffectOf,
  checkDraftAmounts,
  planReversal,
  planTransaction,
  replayHoldings,
  type DraftAmounts,
  type DraftAmountsCheck,
  type HoldingSnapshot,
  type InsufficientQuantity,
  type LedgerDraft,
  type LedgerEntryType,
  type LedgerError,
  type LedgerPlan,
  type LedgerTransaction,
} from "./ledger.js";
export {
  computePortfolio,
  planCash,
  type CashLedgerEntry,
  type CashPosition,
  type Holding,
  type HoldingValuation,
  type Portfolio,
  type PortfolioInput,
  type Transaction,
} from "./portfolio.js";
