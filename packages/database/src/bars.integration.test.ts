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


// Missão de consolidação (11/11/2026), P1: a conferência pós-pregão grava o registro da execução (com antes/depois de
// cada candle corrigido, em `job_runs.details`) e regrava os candles NUMA transação. Sem migration: `details` é jsonb.
describe("commitBarReconciliation — registro + regravação atômicos (bbdc_test, nunca o banco real)", () => {
  let database: Database;
  const correction = {
    at: "17:54",
    fields: ["volume"],
    before: { open: "13.32", high: "13.33", low: "13.31", close: "13.31", volume: "7300" },
    after: { open: "13.32", high: "13.33", low: "13.31", close: "13.31", volume: "972000" },
  };
  const run = (corrections: unknown[]) => ({
    status: "succeeded" as const,
    startedAt: sp("18:30"),
    finishedAt: sp("18:30"),
    error: null,
    details: { sessionDate: "2026-11-10", source: "MT5", symbols: [{ symbol: "BBDC3", changed: ["17:54"], corrections }] },
  });

  beforeEach(async () => {
    loadRootEnvFile();
    database = await prepareTestDatabase(parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL);
    await database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", receivedAt: sp("18:06"), bars: [bar("17:54", "13.32", "13.33", "13.31", "13.31", "7300")] });
  });

  afterEach(async () => {
    await database?.close();
  });

  it("uma divergência: o job_runs guarda antes e depois e o candle passa a ter o valor do MT5", async () => {
    await database.commitBarReconciliation({
      run: run([correction]),
      writes: [{ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", receivedAt: sp("18:30"), bars: [bar("17:54", "13.32", "13.33", "13.31", "13.31", "972000")] }],
    });

    const { bars } = await database.listBars("BBDC3", "LOTE_PADRAO", sp("17:00"), sp("23:59"));
    expect(bars.map((b) => b.volume)).toEqual(["972000"]);
    await expect(database.lastSucceededJobRun("bars.reconcile")).resolves.toMatchObject({ details: { symbols: [{ corrections: [correction] }] } });
  });

  it("falha no meio da regravação desfaz TUDO: nem registro, nem candle trocado (rollback)", async () => {
    await expect(
      database.commitBarReconciliation({
        run: run([correction]),
        writes: [{ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", receivedAt: sp("18:30"), bars: [bar("17:54", "13.32", "13.33", "13.31", "13.31", "972000"), bar("17:55", "x", "x", "x", "x", "1")] }],
      }),
    ).rejects.toThrow();

    const { bars } = await database.listBars("BBDC3", "LOTE_PADRAO", sp("17:00"), sp("23:59"));
    expect(bars.map((b) => b.volume)).toEqual(["7300"]);
    await expect(database.lastSucceededJobRun("bars.reconcile")).resolves.toBeNull();
  });

  it("sem divergência: registra a execução e não toca em candle nenhum", async () => {
    await database.commitBarReconciliation({ run: run([]), writes: [] });

    const { bars } = await database.listBars("BBDC3", "LOTE_PADRAO", sp("17:00"), sp("23:59"));
    expect(bars.map((b) => b.volume)).toEqual(["7300"]);
    await expect(database.lastSucceededJobRun("bars.reconcile")).resolves.toMatchObject({ details: { symbols: [{ corrections: [] }] } });
  });
});

describe("insertMissingBars — recuperação histórica só de candles ausentes (bbdc_test, nunca o banco real)", () => {
  let database: Database;
  const run = { status: "succeeded" as const, startedAt: sp("23:00"), finishedAt: sp("23:00"), error: null, details: { sessionDate: "2026-11-10", source: "MT5", inserted: 2 } };

  beforeEach(async () => {
    loadRootEnvFile();
    database = await prepareTestDatabase(parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL);
    await database.saveBars({ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", receivedAt: sp("18:06"), bars: [bar("10:02", "13.40", "13.41", "13.39", "13.40", "500")] });
  });

  afterEach(async () => {
    await database?.close();
  });

  it("insere os ausentes e o registro juntos; o candle existente não muda", async () => {
    await database.insertMissingBars({
      run,
      writes: [{ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", receivedAt: sp("23:00"), bars: [bar("10:00", "13.30", "13.35", "13.29", "13.34", "1000"), bar("10:01", "13.34", "13.36", "13.33", "13.35", "800")] }],
    });

    const { bars } = await database.listBars("BBDC3", "LOTE_PADRAO", sp("09:00"), sp("23:59"));
    expect(bars).toEqual([bar("10:00", "13.30", "13.35", "13.29", "13.34", "1000"), bar("10:01", "13.34", "13.36", "13.33", "13.35", "800"), bar("10:02", "13.40", "13.41", "13.39", "13.40", "500")]);
    await expect(database.lastSucceededJobRun("bars.backfill")).resolves.toMatchObject({ details: { inserted: 2 } });
  });

  it("candle que já existe é recusado (nunca sobrescreve) e desfaz TUDO: nem ausentes, nem registro", async () => {
    await expect(
      database.insertMissingBars({
        run,
        writes: [{ symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", receivedAt: sp("23:00"), bars: [bar("10:00", "13.30", "13.35", "13.29", "13.34", "1000"), bar("10:02", "9.99", "9.99", "9.99", "9.99", "1")] }],
      }),
    ).rejects.toThrow();

    const { bars } = await database.listBars("BBDC3", "LOTE_PADRAO", sp("09:00"), sp("23:59"));
    expect(bars).toEqual([bar("10:02", "13.40", "13.41", "13.39", "13.40", "500")]);
    await expect(database.lastSucceededJobRun("bars.backfill")).resolves.toBeNull();
  });

  it("falha no 2º ativo desfaz também o 1º (uma transação para todos)", async () => {
    await expect(
      database.insertMissingBars({
        run,
        writes: [
          { symbol: "BBDC3", market: "LOTE_PADRAO", source: "MT5", receivedAt: sp("23:00"), bars: [bar("10:00", "13.30", "13.35", "13.29", "13.34", "1000")] },
          { symbol: "BBDC3F", market: "FRACIONARIO", source: "MT5", receivedAt: sp("23:00"), bars: [bar("10:00", "x", "x", "x", "x", "1")] },
        ],
      }),
    ).rejects.toThrow();

    expect((await database.listBars("BBDC3", "LOTE_PADRAO", sp("09:00"), sp("23:59"))).bars).toHaveLength(1);
    expect((await database.listBars("BBDC3F", "FRACIONARIO", sp("09:00"), sp("23:59"))).bars).toHaveLength(0);
  });
});
