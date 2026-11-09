import { loadRootEnvFile, parseEnv, testDatabaseEnvSchema } from "@bbdc/config";
import { prepareTestDatabase, type Database } from "@bbdc/database";
import { B3_CALENDAR } from "@bbdc/domain";
import { readBrapiFixture } from "@bbdc/testing";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BrapiProvider } from "./brapi-provider.js";
import { QuoteCollector, type TickOutcome } from "./quote-collector.js";

let database: Database;

beforeAll(async () => {
  loadRootEnvFile();
  database = await prepareTestDatabase(parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL);
});
afterAll(async () => {
  await database.close();
});

/** brapi falsa servindo os payloads reais gravados (sem rede). */
const recordedFetch = ((input: string | URL | Request) => {
  const symbol = new URL(input instanceof Request ? input.url : input).searchParams.get("symbols");
  const body = readBrapiFixture(symbol === "BBDC3F" ? "bbdc3f" : "bbdc3");
  return Promise.resolve(new Response(body, { status: 200 }));
}) as typeof fetch;

const silent = { info: () => undefined, warn: () => undefined, error: () => undefined };

function worker(): QuoteCollector {
  return new QuoteCollector({
    provider: new BrapiProvider({ token: "token-de-teste-nao-real", fetch: recordedFetch }),
    calendar: B3_CALENDAR,
    symbols: ["BBDC3", "BBDC3F"],
    saveQuote: (quote) => database.saveQuoteSnapshot(quote),
    recordRun: (run) => database.recordQuoteCollection(run),
    log: silent,
  });
}

describe("coleta brapi no PostgreSQL (ticket 09)", () => {
  it("dois workers na mesma janela ⇒ um snapshot por (symbol, market, source, marketTimestamp)", async () => {
    const now = new Date("2026-11-09T20:06:34.000Z"); // 17h06 em São Paulo, pregão aberto

    const outcomes: TickOutcome[] = await Promise.all([worker().tick(now), worker().tick(now)]);

    const collected = outcomes.filter((o): o is Extract<TickOutcome, { kind: "collected" }> => o.kind === "collected");
    expect(collected).toHaveLength(2);
    expect(collected.reduce((sum, o) => sum + o.inserted, 0)).toBe(2); // BBDC3 + BBDC3F, uma vez cada
    expect(collected.reduce((sum, o) => sum + o.duplicates, 0)).toBe(2);

    const bbdc3 = await database.latestEligibleQuote("BBDC3", "LOTE_PADRAO");
    expect(bbdc3).toMatchObject({ price: "13.4200", source: { name: "BRAPI", plan: "FREE", declaredDelaySeconds: 1800 } });
    expect(await database.latestEligibleQuote("BBDC3F", "FRACIONARIO")).toMatchObject({ price: "13.4200", previousClose: "13.0400" }) // NUMERIC(…,4) no banco; a API formata com 2 casas;
  });

  it("a última execução da coleta fica disponível para o /health", async () => {
    await database.recordQuoteCollection({
      status: "failed",
      startedAt: new Date("2026-11-09T21:00:00.000Z"),
      finishedAt: new Date("2026-11-09T21:00:01.000Z"),
      error: "brapi recusou por limite (429): nova tentativa depois de 60 s.",
    });

    expect(await database.lastQuoteCollection()).toEqual({
      status: "failed",
      startedAt: new Date("2026-11-09T21:00:00.000Z"),
      finishedAt: new Date("2026-11-09T21:00:01.000Z"),
      error: "brapi recusou por limite (429): nova tentativa depois de 60 s.",
    });
  });
});
