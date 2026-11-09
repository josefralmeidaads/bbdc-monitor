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
export {
  computePortfolio,
  type CashLedgerEntry,
  type CashPosition,
  type Holding,
  type HoldingValuation,
  type Portfolio,
  type PortfolioInput,
  type Transaction,
} from "./portfolio.js";
