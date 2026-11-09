import { readBrapiFixture } from "@bbdc/testing";
import { describe, expect, it } from "vitest";
import { BRAPI_FREE_SOURCE, BrapiProvider } from "./brapi-provider.js";

const TOKEN = "token-de-teste-nao-real";
const NOW = new Date("2026-11-09T20:06:34.000Z");

type Reply = { status: number; body?: string; headers?: Record<string, string> } | Error;

interface FakeFetch {
  fetch: typeof fetch;
  calls: { url: string; authorization: string | null }[];
  maxInFlight: () => number;
}

const urlOf = (input: string | URL | Request): URL => new URL(input instanceof Request ? input.url : input);

/** `fetch` falso: responde por símbolo pedido e registra URL/header (para provar que o token não vai na URL). */
function fakeFetch(replies: Record<string, Reply>): FakeFetch {
  const calls: FakeFetch["calls"] = [];
  let inFlight = 0;
  let max = 0;
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = urlOf(input);
    calls.push({ url: url.toString(), authorization: new Headers(init?.headers).get("authorization") });
    inFlight += 1;
    max = Math.max(max, inFlight);
    await new Promise((resolve) => setTimeout(resolve, 1));
    inFlight -= 1;
    const reply = replies[url.searchParams.get("symbols") ?? ""];
    if (!reply) throw new Error(`símbolo inesperado: ${url.search}`);
    if (reply instanceof Error) throw reply;
    return new Response(reply.body ?? "", { status: reply.status, headers: reply.headers ?? {} });
  };
  return { fetch: impl, calls, maxInFlight: () => max };
}

const provider = (f: FakeFetch) => new BrapiProvider({ token: TOKEN, fetch: f.fetch, now: () => NOW });

describe("BrapiProvider — payloads reais gravados em 09/11/2026", () => {
  it("BBDC3 lote padrão: preço e fechamento anterior como string decimal, horário da fonte e proveniência", async () => {
    const result = await provider(fakeFetch({ BBDC3: { status: 200, body: readBrapiFixture("bbdc3") } })).getQuotes(["BBDC3"]);

    expect(result).toEqual({
      ok: true,
      quotes: [
        {
          symbol: "BBDC3",
          market: "LOTE_PADRAO",
          price: "13.42",
          previousClose: "13.03",
          priceType: "LAST_TRADE",
          marketTimestamp: new Date("2026-11-09T20:04:30.000Z"),
          // Semântica de regularMarketTime não documentada (negócio × atualização): fica UNKNOWN até a PoC R-03.
          timestampSemantics: "UNKNOWN",
          receivedAt: NOW,
          source: BRAPI_FREE_SOURCE,
        },
      ],
    });
  });

  it("BBDC3F vira fracionário, separado do lote padrão", async () => {
    const result = await provider(fakeFetch({ BBDC3F: { status: 200, body: readBrapiFixture("bbdc3f") } })).getQuotes(["BBDC3F"]);

    expect(result.ok && result.quotes[0]).toMatchObject({ symbol: "BBDC3F", market: "FRACIONARIO", price: "13.42", previousClose: "13.04" });
  });

  it("plano Gratuito: 1 ativo por requisição e nunca 2 ao mesmo tempo; token só no header", async () => {
    const f = fakeFetch({ BBDC3: { status: 200, body: readBrapiFixture("bbdc3") }, BBDC3F: { status: 200, body: readBrapiFixture("bbdc3f") } });

    const result = await provider(f).getQuotes(["BBDC3", "BBDC3F"]);

    expect(result.ok && result.quotes.map((q) => q.symbol)).toEqual(["BBDC3", "BBDC3F"]);
    expect(f.calls.map((c) => c.url)).toEqual([
      "https://brapi.dev/api/v2/stocks/quote?symbols=BBDC3",
      "https://brapi.dev/api/v2/stocks/quote?symbols=BBDC3F",
    ]);
    expect(f.calls.every((c) => c.authorization === `Bearer ${TOKEN}`)).toBe(true);
    expect(f.calls.some((c) => c.url.includes(TOKEN))).toBe(false);
    expect(f.maxInFlight()).toBe(1);
  });

  it("sem regularMarketTime ⇒ marketTimestamp null (UI: “NÃO INFORMADO”)", async () => {
    const body = JSON.stringify({ results: [{ symbol: "BBDC3", data: { currency: "BRL", regularMarketPrice: 13.42 } }] });

    const result = await provider(fakeFetch({ BBDC3: { status: 200, body } })).getQuotes(["BBDC3"]);

    expect(result.ok && result.quotes[0]).toMatchObject({ marketTimestamp: null, previousClose: null });
  });

  it("404 (ticker sem cotação) ⇒ nenhuma cotação, sem erro", async () => {
    expect(await provider(fakeFetch({ BBDC3F: { status: 404, body: '{"error":true}' } })).getQuotes(["BBDC3F"])).toEqual({ ok: true, quotes: [] });
  });
});

describe("BrapiProvider — erros tipados (spec 040)", () => {
  it.each([
    ["429 com Retry-After", { status: 429, headers: { "retry-after": "120" } }, { code: "RATE_LIMITED", retryAfterSeconds: 120 }],
    ["429 sem Retry-After", { status: 429 }, { code: "RATE_LIMITED", retryAfterSeconds: null }],
    ["401 token inválido", { status: 401 }, { code: "UNAUTHORIZED" }],
    ["403 plano sem o recurso", { status: 403 }, { code: "UNAUTHORIZED" }],
    ["500", { status: 500 }, { code: "UNAVAILABLE" }],
    ["503", { status: 503 }, { code: "UNAVAILABLE" }],
    ["400 (requisição fora da regra do plano)", { status: 400, body: '{"error":true}' }, { code: "INVALID_PAYLOAD" }],
    ["corpo que não é JSON", { status: 200, body: "<html>" }, { code: "INVALID_PAYLOAD" }],
    ["preço zero", { status: 200, body: '{"results":[{"symbol":"BBDC3","data":{"currency":"BRL","regularMarketPrice":0}}]}' }, { code: "INVALID_PAYLOAD" }],
    ["moeda diferente de BRL", { status: 200, body: '{"results":[{"symbol":"BBDC3","data":{"currency":"USD","regularMarketPrice":2.5}}]}' }, { code: "INVALID_PAYLOAD" }],
    ["horário inválido", { status: 200, body: '{"results":[{"symbol":"BBDC3","data":{"currency":"BRL","regularMarketPrice":13.4,"regularMarketTime":"ontem"}}]}' }, { code: "INVALID_PAYLOAD" }],
    ["falha de rede", new TypeError("fetch failed"), { code: "UNAVAILABLE" }],
  ] as const)("%s", async (_case, reply, error) => {
    expect(await provider(fakeFetch({ BBDC3: reply })).getQuotes(["BBDC3"])).toEqual({ ok: false, error });
  });

  it("timeout de 5 s (aqui 20 ms) ⇒ TIMEOUT", async () => {
    const hanging = ((_input: unknown, init?: RequestInit) =>
      new Promise((_resolve, reject) =>
        init?.signal?.addEventListener("abort", () => {
          const reason: unknown = init.signal?.reason;
          reject(reason instanceof Error ? reason : new Error("abortado"));
        }),
      )) as typeof fetch;

    const result = await new BrapiProvider({ token: TOKEN, fetch: hanging, now: () => NOW, timeoutMs: 20 }).getQuotes(["BBDC3"]);

    expect(result).toEqual({ ok: false, error: { code: "TIMEOUT" } });
  });

  it("erro no 2º ativo descarta o lote inteiro (nenhum dado parcial silencioso)", async () => {
    const f = fakeFetch({ BBDC3: { status: 200, body: readBrapiFixture("bbdc3") }, BBDC3F: { status: 429, headers: { "retry-after": "60" } } });

    expect(await provider(f).getQuotes(["BBDC3", "BBDC3F"])).toEqual({ ok: false, error: { code: "RATE_LIMITED", retryAfterSeconds: 60 } });
  });
});
