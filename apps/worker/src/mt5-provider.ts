import { Decimal, toFixed2, type MarketDataProvider, type NormalizedQuote, type ProviderError, type ProviderResult, type QuoteSource } from "@bbdc/domain";
import { z } from "zod";

/**
 * MetaTrader 5 da corretora do investidor, lido pela ponte local `apps/mt5-bridge` (ADR-0010).
 * Atraso não declarado (`null`) até a medição contra a XP: o app nunca diz “ao vivo” sem verificação.
 */
export const MT5_SOURCE: QuoteSource = { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null };

export interface Mt5ProviderOptions {
  /** Só 127.0.0.1: a ponte nunca é exposta na rede. */
  bridgeUrl: string;
  /**
   * Fuso do servidor da corretora: o MT5 entrega o horário do servidor “como se fosse UTC”.
   * Corretoras B3 costumam usar Brasília (−3). Errado ⇒ 3 h no passado (DESATUALIZADO) ou no futuro (INDISPONIVEL): nunca silencioso.
   */
  serverUtcOffsetHours: number;
  fetch?: typeof fetch;
  timeoutMs?: number;
  now?: () => Date;
}

const tickSchema = z.object({
  symbol: z.string(),
  last: z.number().positive(),
  bid: z.number().nonnegative(),
  ask: z.number().nonnegative(),
  timeMsc: z.number().int().positive(),
});

type FetchOne = { ok: true; quote: NormalizedQuote | null } | { ok: false; error: ProviderError };

export class Mt5Provider implements MarketDataProvider {
  private readonly fetch: typeof fetch;
  private readonly timeoutMs: number;
  private readonly now: () => Date;

  constructor(private readonly options: Mt5ProviderOptions) {
    this.fetch = options.fetch ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 2_000;
    this.now = options.now ?? (() => new Date());
  }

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
    const url = new URL("/tick", this.options.bridgeUrl);
    url.searchParams.set("symbol", symbol);

    let response: Response;
    try {
      response = await this.fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(this.timeoutMs) });
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      return { ok: false, error: { code: name === "TimeoutError" || name === "AbortError" ? "TIMEOUT" : "UNAVAILABLE" } };
    }

    if (response.status === 404) return { ok: true, quote: null }; // sem negócio no dia ou símbolo fora da corretora
    if (response.status === 503 || response.status >= 500) return { ok: false, error: { code: "UNAVAILABLE" } };
    if (!response.ok) return { ok: false, error: { code: "INVALID_PAYLOAD" } };

    let json: unknown;
    try {
      json = JSON.parse(await response.text());
    } catch {
      return { ok: false, error: { code: "INVALID_PAYLOAD" } };
    }
    const tick = tickSchema.safeParse(json);
    if (!tick.success || tick.data.symbol !== symbol) return { ok: false, error: { code: "INVALID_PAYLOAD" } };

    return {
      ok: true,
      quote: {
        symbol,
        market: symbol.endsWith("F") ? "FRACIONARIO" : "LOTE_PADRAO",
        price: toFixed2(new Decimal(tick.data.last.toString())),
        previousClose: null,
        priceType: "LAST_TRADE",
        marketTimestamp: new Date(tick.data.timeMsc - this.options.serverUtcOffsetHours * 3_600_000),
        timestampSemantics: "UNKNOWN",
        receivedAt: this.now(),
        source: MT5_SOURCE,
      },
    };
  }
}
