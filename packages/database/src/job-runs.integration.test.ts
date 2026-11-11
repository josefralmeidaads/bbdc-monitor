import { loadRootEnvFile, parseEnv, testDatabaseEnvSchema } from "@bbdc/config";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { prepareTestDatabase, type Database } from "./database.js";

describe("job_runs com detalhes (bloco 0: conferência das barras e backup)", () => {
  let database: Database;

  beforeEach(async () => {
    loadRootEnvFile();
    database = await prepareTestDatabase(parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL);
  });

  afterEach(async () => {
    await database?.close();
  });

  it("devolve a última execução bem-sucedida do job, com os detalhes gravados, ignorando falhas mais novas e outros jobs", async () => {
    const at = (time: string) => new Date(`2026-11-10T${time}:00.000-03:00`);
    await database.recordJobRun("bars.reconcile", { status: "succeeded", startedAt: at("18:30"), finishedAt: at("18:30"), error: null, details: { sessionDate: "2026-11-09" } });
    await database.recordJobRun("bars.reconcile", { status: "succeeded", startedAt: at("18:31"), finishedAt: at("18:31"), error: null, details: { sessionDate: "2026-11-10", symbols: [{ symbol: "BBDC3", mt5Bars: 441, storedBars: 441 }] } });
    await database.recordJobRun("bars.reconcile", { status: "failed", startedAt: at("18:40"), finishedAt: at("18:40"), error: "MT5 sem resposta", details: { sessionDate: "2026-11-11" } });
    await database.recordJobRun("db.backup", { status: "succeeded", startedAt: at("18:50"), finishedAt: at("18:50"), error: null, details: { sessionDate: "2026-11-12" } });

    await expect(database.lastSucceededJobRun("bars.reconcile")).resolves.toEqual({
      status: "succeeded",
      startedAt: at("18:31"),
      finishedAt: at("18:31"),
      error: null,
      details: { sessionDate: "2026-11-10", symbols: [{ symbol: "BBDC3", mt5Bars: 441, storedBars: 441 }] },
    });
    await expect(database.lastSucceededJobRun("db.backup")).resolves.toMatchObject({ details: { sessionDate: "2026-11-12" } });
  });

  it("sem execução bem-sucedida devolve null; linha antiga sem detalhes volta com details null", async () => {
    await expect(database.lastSucceededJobRun("db.backup")).resolves.toBeNull();

    const at = new Date("2026-11-10T21:00:00.000Z");
    await database.recordRealtimeCollection({ status: "succeeded", startedAt: at, finishedAt: at, error: null });
    await expect(database.lastRealtimeCollection()).resolves.toEqual({ status: "succeeded", startedAt: at, finishedAt: at, error: null, details: null });
  });
});
