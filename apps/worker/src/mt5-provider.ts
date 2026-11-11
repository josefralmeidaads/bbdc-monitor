import { Decimal, marketOf, saoPauloDate, toFixed2, type MarketDataProvider, type NormalizedQuote, type PriceBar, type ProviderError, type ProviderResult } from "@bbdc/domain";
import { z } from "zod";

/** Fonte MT5 (ADR-0010) mora no domínio; reexportada aqui para os chamadores do worker. */
export { MT5_SOURCE } from "@bbdc/domain";
import { MT5_SOURCE } from "@bbdc/domain";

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

const ratesSchema = z.object({
  symbol: z.string(),
  bars: z.array(
    z.object({
      time: z.number().int().nonnegative(),
      open: z.number().positive(),
      high: z.number().positive(),
      low: z.number().positive(),
      close: z.number().positive(),
      volume: z.number().int().nonnegative(),
    }),
  ),
  /** Negócios do pregão corrente (`session_deals` do MT5) e o horário cru da última barra (ponte ≥ ticket 42). */
  session: z.object({ deals: z.number().int().nonnegative(), lastBarTime: z.number().int().nonnegative() }).nullable().optional(),
});

/** Negócios do pregão `date` (AAAA-MM-DD, São Paulo), como a “Qtd. Negociada” da corretora. */
export interface SessionDeals {
  date: string;
  deals: number;
}
export type BarsResult = { ok: true; bars: PriceBar[]; session: SessionDeals | null } | { ok: false; error: ProviderError };
const price = (value: number) => toFixed2(new Decimal(value.toString()));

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
        market: marketOf(symbol),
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

  /** Barras M1 de `from` até `to` (ADR-0011). O MT5 fala no relógio do servidor “como se fosse UTC”. */
  async getBars(symbol: string, from: Date, to: Date): Promise<BarsResult> {
    const offsetSeconds = this.options.serverUtcOffsetHours * 3_600;
    const url = new URL("/rates", this.options.bridgeUrl);
    url.searchParams.set("symbol", symbol);
    url.searchParams.set("from", String(Math.floor(from.getTime() / 1000) + offsetSeconds));
    url.searchParams.set("to", String(Math.floor(to.getTime() / 1000) + offsetSeconds));

    let response: Response;
    try {
      // 7 dias de M1 na 1ª carga: mais folga que o /tick.
      response = await this.fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(this.timeoutMs * 5) });
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      return { ok: false, error: { code: name === "TimeoutError" || name === "AbortError" ? "TIMEOUT" : "UNAVAILABLE" } };
    }
    if (response.status === 404 || response.status >= 500) return { ok: false, error: { code: "UNAVAILABLE" } };
    if (!response.ok) return { ok: false, error: { code: "INVALID_PAYLOAD" } };

    let json: unknown;
    try {
      json = JSON.parse(await response.text());
    } catch {
      return { ok: false, error: { code: "INVALID_PAYLOAD" } };
    }
    const parsed = ratesSchema.safeParse(json);
    if (!parsed.success || parsed.data.symbol !== symbol) return { ok: false, error: { code: "INVALID_PAYLOAD" } };
    return {
      ok: true,
      bars: parsed.data.bars.map((b) => ({
        start: new Date((b.time - offsetSeconds) * 1000),
        open: price(b.open),
        high: price(b.high),
        low: price(b.low),
        close: price(b.close),
        volume: String(b.volume),
      })),
      session: parsed.data.session ? { date: saoPauloDate(new Date((parsed.data.session.lastBarTime - offsetSeconds) * 1000)), deals: parsed.data.session.deals } : null,
    };
  }
}
