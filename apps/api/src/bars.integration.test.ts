import { barsResponseSchema } from "@bbdc/contracts";
import { prepareTestDatabase, type Database } from "@bbdc/database";
import type { PriceBar } from "@bbdc/domain";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { testDatabaseUrl } from "./test-support.js";

const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
const m1 = (date: string, time: string, open: string, high: string, low: string, close: string, volume: string): PriceBar => ({
  start: sp(date, time),
  open,
  high,
  low,
  close,
  volume,
});
const NOW = sp("2026-11-10", "10:07");

async function getBars(database: Database, query: string) {
  const app = await buildApp({ database, now: () => NOW });
  const response = await app.inject({ method: "GET", url: `/api/v1/bars${query}` });
  await app.close();
  return response;
}

describe("GET /api/v1/bars (ADR-0011)", () => {
  let database: Database;

  beforeEach(async () => {
    database = await prepareTestDatabase(testDatabaseUrl());
  });

  afterEach(async () => {
    await database?.close();
  });

  it("barras M1 do MT5 agregadas em 5 min do último pregão, com fonte e horário da última barra", async () => {
    const save = (bars: PriceBar[]) => database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", bars, receivedAt: NOW });
    await save([m1("2026-11-09", "17:54", "13.41", "13.42", "13.39", "13.42", "691000")]); // pregão anterior: fora do 1D
    await save([
      m1("2026-11-10", "10:03", "13.48", "13.52", "13.48", "13.51", "25800"),
      m1("2026-11-10", "10:04", "13.52", "13.54", "13.52", "13.53", "10000"),
    ]);
    // Barra corrente regravada com mais negócios: atualiza, não duplica.
    await save([m1("2026-11-10", "10:04", "13.52", "13.54", "13.52", "13.54", "14900"), m1("2026-11-10", "10:05", "13.55", "13.59", "13.55", "13.58", "10100")]);

    const response = await getBars(database, "?symbol=BBDC3&timeframe=5m&range=1D");

    expect(response.statusCode).toBe(200);
    expect(response.headers["cache-control"]).toBe("no-store");
    const body = barsResponseSchema.parse(response.json());
    expect(body).toMatchObject({ symbol: "BBDC3", market: "LOTE_PADRAO", timeframe: "5m", range: "1D", source: { name: "MT5", plan: "CORRETORA" } });
    expect(body.bars).toEqual([
      { start: "2026-11-10T13:00:00.000Z", open: "13.48", high: "13.54", low: "13.48", close: "13.54", volume: "40700" },
      { start: "2026-11-10T13:05:00.000Z", open: "13.55", high: "13.59", low: "13.55", close: "13.58", volume: "10100" },
    ]);
    expect(body.lastBarAt).toBe("2026-11-10T13:05:00.000Z");
    // Cabeçalho como o Home Broker: último 13,58 contra o fechamento do pregão anterior 13,42 ⇒ +1,19%.
    expect(body.quote).toEqual({ last: "13.58", previousClose: "13.42", changePct: "1.19" });
  });

  it("sem barras ⇒ lista vazia e lastBarAt nulo (nunca inventa candle)", async () => {
    const body = barsResponseSchema.parse((await getBars(database, "")).json());

    expect(body).toMatchObject({ symbol: "BBDC3", timeframe: "5m", range: "1D", bars: [], lastBarAt: null, source: null, quote: null });
  });

  it.each([["?timeframe=2m"], ["?range=10Y"], ["?symbol=PETR4"], ["?timeframe=1m&range=6M"]])("parâmetro inválido %s ⇒ 400 problem+json", async (query) => {
    const response = await getBars(database, query);

    expect(response.statusCode).toBe(400);
    expect(response.headers["content-type"]).toContain("application/problem+json");
  });
});
