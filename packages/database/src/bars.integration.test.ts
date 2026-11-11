import { loadRootEnvFile, parseEnv, testDatabaseEnvSchema } from "@bbdc/config";
import type { PriceBar } from "@bbdc/domain";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { prepareTestDatabase, type Database } from "./database.js";

const sp = (time: string) => new Date(`2026-11-10T${time}:00.000-03:00`);
const bar = (time: string, open: string, high: string, low: string, close: string, volume: string): PriceBar => ({ start: sp(time), open, high, low, close, volume });

describe("rewriteBars — correção explícita de barras numa transação (ticket 43)", () => {
  let database: Database;

  beforeEach(async () => {
    loadRootEnvFile();
    database = await prepareTestDatabase(parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL);
    await database.saveBars({
      symbol: "BBDC3",
      market: "LOTE_PADRAO",
      source: "MT5",
      receivedAt: sp("18:06"),
      bars: [bar("17:53", "13.33", "13.33", "13.32", "13.33", "42600"), bar("17:54", "13.32", "13.33", "13.31", "13.31", "7300"), bar("18:05", "13.31", "13.31", "13.31", "13.31", "964700")],
    });
  });

  afterEach(async () => {
    await database?.close();
  });

  it("grava a 17:54 somada e remove o 18:05 juntos; o resto do dia não muda", async () => {
    await database.rewriteBars({
      symbol: "BBDC3",
      market: "LOTE_PADRAO",
      source: "MT5",
      receivedAt: sp("23:00"),
      upsert: [bar("17:54", "13.32", "13.33", "13.31", "13.31", "972000")],
      remove: [sp("18:05")],
    });

    const { bars } = await database.listBars("BBDC3", "LOTE_PADRAO", sp("17:00"), sp("23:59"));
    expect(bars).toEqual([bar("17:53", "13.33", "13.33", "13.32", "13.33", "42600"), bar("17:54", "13.32", "13.33", "13.31", "13.31", "972000")]);
  });

  it("falha no meio (preço inválido numa barra) desfaz tudo: nada muda", async () => {
    await expect(
      database.rewriteBars({
        symbol: "BBDC3",
        market: "LOTE_PADRAO",
        source: "MT5",
        receivedAt: sp("23:00"),
        upsert: [bar("17:54", "13.32", "13.33", "13.31", "13.31", "972000"), { ...bar("17:55", "x", "x", "x", "x", "1") }],
        remove: [sp("18:05")],
      }),
    ).rejects.toThrow();

    const { bars } = await database.listBars("BBDC3", "LOTE_PADRAO", sp("17:00"), sp("23:59"));
    expect(bars.map((b) => [b.start.toISOString(), b.volume])).toEqual([
      [sp("17:53").toISOString(), "42600"],
      [sp("17:54").toISOString(), "7300"],
      [sp("18:05").toISOString(), "964700"],
    ]);
  });

  it("só barras do MT5 existem (constraint ck_quote_bars_source): a correção nunca mistura fontes", async () => {
    await expect(
      database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MANUAL", receivedAt: sp("18:10"), bars: [bar("17:54", "13.00", "13.00", "13.00", "13.00", "1")] }),
    ).rejects.toThrow(/ck_quote_bars_source/);
  });
});

