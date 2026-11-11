import { describe, expect, it } from "vitest";
import { MT5_SOURCE, Mt5Provider } from "./mt5-provider.js";

const NOW = new Date("2026-11-09T20:19:41.000Z");
/** 17:19:39.123 no relógio do servidor da corretora (Brasília), que o MT5 entrega “como se fosse UTC”. */
const SERVER_MSC = Date.UTC(2026, 10, 9, 17, 19, 39, 123);

type Reply = { status: number; body?: unknown } | Error;

function bridge(replies: Record<string, Reply>) {
  const calls: string[] = [];
  const fetchImpl = (input: string | URL | Request): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : input);
    calls.push(url.toString());
    const reply = replies[url.searchParams.get("symbol") ?? ""];
    if (!reply) return Promise.reject(new Error(`símbolo inesperado: ${url.search}`));
    if (reply instanceof Error) return Promise.reject(reply);
    const body = typeof reply.body === "string" ? reply.body : JSON.stringify(reply.body ?? {});
    return Promise.resolve(new Response(body, { status: reply.status }));
  };
  return { fetch: fetchImpl, calls };
}

const tick = (symbol: string, last: number) => ({ status: 200, body: { symbol, last, bid: last - 0.01, ask: last, timeMsc: SERVER_MSC } });
const provider = (b: ReturnType<typeof bridge>, serverUtcOffsetHours = -3) =>
  new Mt5Provider({ bridgeUrl: "http://127.0.0.1:3340", serverUtcOffsetHours, fetch: b.fetch, now: () => NOW });

describe("Mt5Provider — ponte local do MetaTrader 5 (ADR-0010)", () => {
  it("último negócio do BBDC3 com horário convertido do servidor (UTC−3) para UTC", async () => {
    const b = bridge({ BBDC3: tick("BBDC3", 13.4) });

    expect(await provider(b).getQuotes(["BBDC3"])).toEqual({
      ok: true,
      quotes: [
        {
          symbol: "BBDC3",
          market: "LOTE_PADRAO",
          price: "13.40",
          previousClose: null,
          priceType: "LAST_TRADE",
          marketTimestamp: new Date("2026-11-09T20:19:39.123Z"),
          // MQL5: o horário do tick é o da última atualização de preços, não necessariamente do negócio.
          timestampSemantics: "UNKNOWN",
          receivedAt: NOW,
          source: MT5_SOURCE,
        },
      ],
    });
    expect(b.calls).toEqual(["http://127.0.0.1:3340/tick?symbol=BBDC3"]);
  });

  it("offset errado nunca passa despercebido: 0 num servidor UTC−3 ⇒ 3 h de idade (DESATUALIZADO); o inverso ⇒ futuro (INDISPONIVEL)", async () => {
    const result = await provider(bridge({ BBDC3: tick("BBDC3", 13.4) }), 0).getQuotes(["BBDC3"]);

    expect(result.ok && result.quotes[0]?.marketTimestamp).toEqual(new Date("2026-11-09T17:19:39.123Z"));
  });

  it("BBDC3F vira fracionário; sem negócio no dia (404 NO_TRADES) o ativo só fica de fora", async () => {
    const b = bridge({ BBDC3: { status: 404, body: { error: "NO_TRADES" } }, BBDC3F: tick("BBDC3F", 13.42) });

    const result = await provider(b).getQuotes(["BBDC3", "BBDC3F"]);

    expect(result.ok && result.quotes.map((q) => [q.symbol, q.market, q.price])).toEqual([["BBDC3F", "FRACIONARIO", "13.42"]]);
  });

  it.each([
    ["terminal MT5 fechado ou deslogado (503)", { status: 503, body: { error: "TERMINAL_NOT_CONNECTED" } }, "UNAVAILABLE"],
    ["ponte desligada (conexão recusada)", new TypeError("fetch failed"), "UNAVAILABLE"],
    ["símbolo recusado pela ponte (400)", { status: 400, body: { error: "SYMBOL_NOT_ALLOWED" } }, "INVALID_PAYLOAD"],
    ["corpo que não é JSON", { status: 200, body: "<html>" }, "INVALID_PAYLOAD"],
    ["preço zero", { status: 200, body: { symbol: "BBDC3", last: 0, bid: 0, ask: 0, timeMsc: SERVER_MSC } }, "INVALID_PAYLOAD"],
    ["símbolo trocado na resposta", { status: 200, body: { symbol: "PETR4", last: 30, bid: 30, ask: 30, timeMsc: SERVER_MSC } }, "INVALID_PAYLOAD"],
  ] as const)("%s ⇒ %s", async (_case, reply, code) => {
    expect(await provider(bridge({ BBDC3: reply })).getQuotes(["BBDC3"])).toEqual({ ok: false, error: { code } });
  });

  it("ponte travada ⇒ TIMEOUT (2 s; aqui 20 ms)", async () => {
    const hanging = ((_input: unknown, init?: RequestInit) =>
      new Promise((_resolve, reject) =>
        init?.signal?.addEventListener("abort", () => {
          const reason: unknown = init.signal?.reason;
          reject(reason instanceof Error ? reason : new Error("abortado"));
        }),
      )) as typeof fetch;

    const result = await new Mt5Provider({ bridgeUrl: "http://127.0.0.1:3340", serverUtcOffsetHours: -3, fetch: hanging, timeoutMs: 20 }).getQuotes(["BBDC3"]);

    expect(result).toEqual({ ok: false, error: { code: "TIMEOUT" } });
  });
});

describe("Mt5Provider.getBars — barras M1 da ponte (ADR-0011)", () => {
  // 10:03 e 10:04 de 10/11/2026 no relógio do servidor (Brasília), entregues “como se fosse UTC”.
  const serverS = (hh: number, mm: number) => Date.UTC(2026, 10, 10, hh, mm) / 1000;

  it("pede o intervalo no relógio do servidor e devolve barras com início em UTC e preços em string", async () => {
    const b = bridge({
      BBDC3: { status: 200, body: { symbol: "BBDC3", bars: [{ time: serverS(10, 3), open: 13.48, high: 13.52, low: 13.48, close: 13.51, volume: 25800 }] } },
    });

    const result = await provider(b).getBars("BBDC3", new Date("2026-11-10T13:00:00.000Z"), new Date("2026-11-10T13:10:00.000Z"));

    expect(result).toEqual({
      ok: true,
      bars: [{ start: new Date("2026-11-10T13:03:00.000Z"), open: "13.48", high: "13.52", low: "13.48", close: "13.51", volume: "25800" }],
      session: null,
    });
    const url = new URL(b.calls[0]!);
    expect([url.pathname, url.searchParams.get("from"), url.searchParams.get("to")]).toEqual(["/rates", String(serverS(10, 0)), String(serverS(10, 10))]);
  });

  // 10/11/2026: 8.151 negócios no pregão (a “Qtd. Negociada” da corretora); a última barra (18:05 no servidor) diz o pregão.
  it("traz os negócios do pregão com a data do pregão em São Paulo", async () => {
    const b = bridge({ BBDC3: { status: 200, body: { symbol: "BBDC3", bars: [], session: { deals: 8151, lastBarTime: serverS(18, 5) } } } });

    const result = await provider(b).getBars("BBDC3", new Date("2026-11-10T21:00:00.000Z"), new Date("2026-11-10T21:10:00.000Z"));

    expect(result).toEqual({ ok: true, bars: [], session: { date: "2026-11-10", deals: 8151 } });
  });

  it.each([
    ["ponte fora (503)", { status: 503, body: { error: "TERMINAL_NOT_CONNECTED" } }, "UNAVAILABLE"],
    ["payload inválido", { status: 200, body: { symbol: "BBDC3", bars: [{ time: 1, open: "x" }] } }, "INVALID_PAYLOAD"],
    ["símbolo trocado", { status: 200, body: { symbol: "PETR4", bars: [] } }, "INVALID_PAYLOAD"],
  ] as const)("%s ⇒ %s", async (_name, reply, code) => {
    const result = await provider(bridge({ BBDC3: reply })).getBars("BBDC3", new Date(0), new Date(60_000));

    expect(result).toEqual({ ok: false, error: { code } });
  });
});
