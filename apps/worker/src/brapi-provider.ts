import { Decimal, toFixed2, type MarketDataProvider, type NormalizedQuote, type ProviderError, type ProviderResult, type QuoteSource } from "@bbdc/domain";
import { z } from "zod";

/**
 * brapi Gratuito (ADR-0005): ~30 min de atraso declarado, 15.000 req/mês, 1 ativo por requisição,
 * 1 requisição simultânea. Endpoint v2 (recomendado pela brapi para integrações novas).
 */
export const BRAPI_FREE_SOURCE: QuoteSource = {
  name: "BRAPI",
  plan: "FREE",
  declaredDelaySeconds: 1800,
  termsUrl: "https://brapi.dev/pricing",
};

export interface BrapiProviderOptions {
  /** Segredo do servidor; vai só no header `Authorization`, nunca na URL nem em log. */
  token: string;
  fetch?: typeof fetch;
  baseUrl?: string;
  /** Spec 040: timeout de 5 s por requisição. */
  timeoutMs?: number;
  now?: () => Date;
}

const quoteItemSchema = z.object({
  symbol: z.string(),
  data: z.object({
    currency: z.literal("BRL"),
    regularMarketPrice: z.number().positive(),
    regularMarketPreviousClose: z.number().positive().nullish(),
    regularMarketTime: z.iso.datetime({ offset: true }).nullish(),
  }),
});

const responseSchema = z.object({ results: z.array(z.unknown()) });

type FetchOne = { ok: true; quote: NormalizedQuote | null } | { ok: false; error: ProviderError };

const money = (value: number): string => toFixed2(new Decimal(value.toString()));

export class BrapiProvider implements MarketDataProvider {
  private readonly fetch: typeof fetch;
  private readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly now: () => Date;

  constructor(private readonly options: BrapiProviderOptions) {
    this.fetch = options.fetch ?? globalThis.fetch;
    this.baseUrl = options.baseUrl ?? "https://brapi.dev";
    this.timeoutMs = options.timeoutMs ?? 5_000;
    this.now = options.now ?? (() => new Date());
  }

  /** Um ativo por vez, em sequência (limite do plano Gratuito). Qualquer erro descarta o lote. */
  async getQuotes(symbols: readonly string[]): Promise<ProviderResult> {
    const quotes: NormalizedQuote[] = [];
    for (const symbol of symbols) {
      const result = await this.fetchOne(symbol);
      if (!result.ok) return result;
      if (result.quote) quotes.push(result.quote);
    }
    return { ok: true, quotes };
  }

  private async fetchOne(symbol: string): Promise<FetchOne> {
    const url = new URL("/api/v2/stocks/quote", this.baseUrl);
    url.searchParams.set("symbols", symbol);

    let response: Response;
    try {
      response = await this.fetch(url, {
        headers: { authorization: `Bearer ${this.options.token}`, accept: "application/json" },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const name = error instanceof Error || error instanceof DOMException ? error.name : "";
      return { ok: false, error: { code: name === "TimeoutError" || name === "AbortError" ? "TIMEOUT" : "UNAVAILABLE" } };
    }

    if (response.status === 404) return { ok: true, quote: null };
    if (response.status === 401 || response.status === 403) return { ok: false, error: { code: "UNAUTHORIZED" } };
    if (response.status === 429) {
      const retryAfter = Number.parseInt(response.headers.get("retry-after") ?? "", 10);
      return { ok: false, error: { code: "RATE_LIMITED", retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter >= 0 ? retryAfter : null } };
    }
    if (response.status >= 500) return { ok: false, error: { code: "UNAVAILABLE" } };
    if (!response.ok) return { ok: false, error: { code: "INVALID_PAYLOAD" } };

    return this.parse(symbol, await response.text());
  }

  private parse(symbol: string, text: string): FetchOne {
    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return { ok: false, error: { code: "INVALID_PAYLOAD" } };
    }
    const envelope = responseSchema.safeParse(json);
    if (!envelope.success) return { ok: false, error: { code: "INVALID_PAYLOAD" } };

    const raw = envelope.data.results.find((item) => typeof item === "object" && item !== null && "symbol" in item && item.symbol === symbol);
    if (raw === undefined) return { ok: true, quote: null };
    const item = quoteItemSchema.safeParse(raw);
    if (!item.success) return { ok: false, error: { code: "INVALID_PAYLOAD" } };

    const { data } = item.data;
    return {
      ok: true,
      quote: {
        symbol,
        market: symbol.endsWith("F") ? "FRACIONARIO" : "LOTE_PADRAO",
        price: money(data.regularMarketPrice),
        previousClose: data.regularMarketPreviousClose ? money(data.regularMarketPreviousClose) : null,
        priceType: "LAST_TRADE",
        marketTimestamp: data.regularMarketTime ? new Date(data.regularMarketTime) : null,
        timestampSemantics: "UNKNOWN",
        receivedAt: this.now(),
        source: BRAPI_FREE_SOURCE,
      },
    };
  }
}
