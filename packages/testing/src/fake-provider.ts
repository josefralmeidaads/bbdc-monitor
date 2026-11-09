import type { MarketDataProvider, NormalizedQuote, ProviderError, ProviderResult, QuoteSource } from "@bbdc/domain";

/** Fonte de teste: a UI mostra o selo “Fonte de teste” sempre que `source.name` for `FAKE`. */
export const FAKE_SOURCE: QuoteSource = { name: "FAKE", plan: null, declaredDelaySeconds: null, termsUrl: null };

export interface FakeQuoteInput {
  symbol?: string;
  market?: NormalizedQuote["market"];
  price: string;
  previousClose?: string | null;
  marketTimestamp: Date | null;
  receivedAt?: Date;
}

/** Monta uma cotação normalizada da fonte de teste (lote padrão BBDC3 por padrão). */
export function fakeQuote({
  symbol = "BBDC3",
  market = "LOTE_PADRAO",
  price,
  previousClose = null,
  marketTimestamp,
  receivedAt = marketTimestamp ?? new Date(),
}: FakeQuoteInput): NormalizedQuote {
  return {
    symbol,
    market,
    price,
    previousClose,
    priceType: "LAST_TRADE",
    marketTimestamp,
    timestampSemantics: "UNKNOWN",
    receivedAt,
    source: FAKE_SOURCE,
  };
}

export type FakeProviderScript = { quotes: readonly NormalizedQuote[] } | { error: ProviderError };

/**
 * `MarketDataProvider` determinístico para testes, CI e desenvolvimento (ADR-0005).
 * Nunca acessa a rede; devolve só as cotações dos símbolos pedidos.
 */
export class FakeProvider implements MarketDataProvider {
  constructor(private readonly script: FakeProviderScript) {}

  getQuotes(symbols: readonly string[]): Promise<ProviderResult> {
    if ("error" in this.script) return Promise.resolve({ ok: false, error: this.script.error });
    const wanted = new Set(symbols);
    return Promise.resolve({ ok: true, quotes: this.script.quotes.filter((quote) => wanted.has(quote.symbol)) });
  }
}
