import type { DecimalString } from "./decimal.js";

/** Lote padrão (BBDC3) marca a posição; fracionário (BBDC3F) aparece separado (ADR-0006 §4). */
export type MarketSegment = "LOTE_PADRAO" | "FRACIONARIO";

/** `MT5`: terminal MetaTrader 5 da corretora do investidor, via ponte local (ADR-0010). */
/** `BRAPI` só existe em snapshots antigos do banco (fonte removida em 10/11/2026; nunca marca a posição). */
export type QuoteSourceName = "FAKE" | "BRAPI" | "B3_COTAHIST" | "MANUAL" | "MT5";

/** Proveniência obrigatória de toda cotação (ADR-0006 §1). */
export interface QuoteSource {
  name: QuoteSourceName;
  plan: string | null;
  declaredDelaySeconds: number | null;
  termsUrl: string | null;
}

/** Cotação normalizada que um provedor entrega, antes da classificação de frescor (spec 040, ticket 07). */
export interface NormalizedQuote {
  symbol: string;
  market: MarketSegment;
  price: DecimalString;
  previousClose: DecimalString | null;
  priceType: "LAST_TRADE" | "CLOSE";
  /** Horário a que o preço se refere; `null` ⇒ “NÃO INFORMADO” e inutilizável para decisão. */
  marketTimestamp: Date | null;
  timestampSemantics: "UNKNOWN" | "LAST_TRADE" | "SESSION_CLOSE";
  receivedAt: Date;
  source: QuoteSource;
}

export type ProviderError =
  | { code: "RATE_LIMITED"; retryAfterSeconds: number | null }
  | { code: "TIMEOUT" | "UNAVAILABLE" | "INVALID_PAYLOAD" | "UNAUTHORIZED" };

export type ProviderResult = { ok: true; quotes: NormalizedQuote[] } | { ok: false; error: ProviderError };

/** Adapter de fonte de cotação (ADR-0005/0010): MT5, COTAHIST, manual e fake implementam esta porta. */
export interface MarketDataProvider {
  getQuotes(symbols: readonly string[]): Promise<ProviderResult>;
}

/** MetaTrader 5 da corretora do investidor (ADR-0010): fonte padrão; atraso não declarado ⇒ nunca “ao vivo”. */
export const MT5_SOURCE: QuoteSource = { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null };
