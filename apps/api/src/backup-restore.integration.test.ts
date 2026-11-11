import { mkdtemp, readdir, rm, writeFile, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { backupEnvSchema, parseEnv } from "@bbdc/config";
import { createBackup, createDatabase, dropScratchDatabase, prepareTestDatabase, recreateScratchDatabase, restoreBackup, type Database } from "@bbdc/database";
import { FakeProvider, fakeQuote } from "@bbdc/testing";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { signIn, testDatabaseUrl } from "./test-support.js";

const NOW = new Date("2026-11-10T21:40:00.000Z");
/** Banco descartável só deste teste (nunca o `bbdc_restore` que o investidor pode estar inspecionando). */
const SCRATCH = "bbdc_restore_test";

async function portfolioBody(database: Database): Promise<unknown> {
  const app = await buildApp({ database, now: () => NOW, allowFakeQuotes: true });
  const cookie = await signIn(app, database);
  const response = await app.inject({ method: "GET", url: "/api/v1/portfolio", headers: { cookie } });
  await app.close();
  expect(response.statusCode).toBe(200);
  return response.json();
}

describe("backup e restauração do PostgreSQL (ticket 29, bloco 0) — Docker real", () => {
  const url = testDatabaseUrl();
  const { POSTGRES_CONTAINER: container } = parseEnv(backupEnvSchema, { ...process.env, DATABASE_URL: url });
  let database: Database;
  let dir: string;

  beforeEach(async () => {
    database = await prepareTestDatabase(url);
    await database.seedInitialPortfolio();
    const provider = new FakeProvider({ quotes: [fakeQuote({ price: "13.31", marketTimestamp: new Date("2026-11-10T21:05:31.000Z") })] });
    const result = await provider.getQuotes(["BBDC3"]);
    if (!result.ok) throw new Error("FakeProvider falhou");
    for (const quote of result.quotes) await database.saveQuoteSnapshot(quote);
    await database.saveBars({
      symbol: "BBDC3",
      market: "LOTE_PADRAO",
      source: "MT5",
      receivedAt: NOW,
      bars: [
        { start: new Date("2026-11-09T20:54:00.000Z"), open: "13.43", high: "13.43", low: "13.42", close: "13.42", volume: "1000" },
        { start: new Date("2026-11-10T13:00:00.000Z"), open: "13.48", high: "13.50", low: "13.47", close: "13.49", volume: "2100" },
      ],
    });
    dir = await mkdtemp(join(tmpdir(), "bbdc-backup-test-"));
  });

  afterEach(async () => {
    await database?.close();
    await dropScratchDatabase({ url, container, database: SCRATCH });
    await rm(dir, { recursive: true, force: true });
  });

  it("restauração em banco limpo reproduz o GET /portfolio idêntico (CA do ticket 29) e cada tabela bate com a ficha", async () => {
    const before = await portfolioBody(database);
    // A comparação é de uma carteira de verdade: 40 BBDC3 marcadas a 13,31 (não dois corpos vazios iguais).
    expect(before).toMatchObject({ holdings: [{ symbol: "BBDC3", quantity: 40, mark: { price: "13.31" }, marketValue: "532.40" }] });

    const backup = await createBackup({ url, container, dir, keep: 14, now: NOW, scratchDatabase: SCRATCH });

    expect(backup.manifest).toMatchObject({ database: "bbdc_test", file: "bbdc_test_2026-11-10_18-40-00.dump" });
    expect(backup.manifest.tables).toMatchObject({ transactions: { rows: 1 }, quote_bars: { rows: 2 }, quote_snapshots: { rows: 1 } });
    expect((await readdir(dir)).sort()).toEqual(["bbdc_test_2026-11-10_18-40-00.dump", "bbdc_test_2026-11-10_18-40-00.json"]);

    const restored = await restoreBackup({ url, container, file: backup.file, into: { kind: "scratch", database: SCRATCH }, keepScratch: true });
    expect(restored.problems).toEqual([]);

    const restoredDb = createDatabase({ url: url.replace(/\/bbdc_test(\?|$)/, `/${SCRATCH}$1`) });
    try {
      expect(await portfolioBody(restoredDb)).toEqual(before);
    } finally {
      await restoredDb.close();
    }
  }, 90_000);

  it("desastre (volume perdido): restaura no banco principal recém-criado e vazio, e o GET /portfolio volta idêntico", async () => {
    const before = await portfolioBody(database);
    const backup = await createBackup({ url, container, dir, keep: 14, now: NOW, scratchDatabase: SCRATCH });
    await recreateScratchDatabase({ url, container, database: SCRATCH }); // faz o papel do bbdc_dev novo depois do db:up
    const emptyUrl = url.replace(/\/bbdc_test(\?|$)/, `/${SCRATCH}$1`);

    const restored = await restoreBackup({ url: emptyUrl, container, file: backup.file, into: { kind: "empty-target" } });

    expect(restored).toMatchObject({ database: SCRATCH, problems: [] });
    const restoredDb = createDatabase({ url: emptyUrl });
    try {
      expect(await portfolioBody(restoredDb)).toEqual(before);
    } finally {
      await restoredDb.close();
    }
  }, 90_000);

  it("arquivo alterado depois do backup é recusado antes de restaurar (sha256 da ficha)", async () => {
    const backup = await createBackup({ url, container, dir, keep: 14, now: NOW, scratchDatabase: SCRATCH });
    const bytes = await readFile(backup.file);
    bytes[bytes.length - 1] = bytes[bytes.length - 1]! ^ 0xff;
    await writeFile(backup.file, bytes);

    await expect(restoreBackup({ url, container, file: backup.file, into: { kind: "scratch", database: SCRATCH } })).rejects.toThrow(/sha256/);
  }, 90_000);

  it("restaurar no banco principal só entra em banco vazio: com tabelas, recusa sem tocar em nada", async () => {
    const backup = await createBackup({ url, container, dir, keep: 14, now: NOW, scratchDatabase: SCRATCH });
    await database.recordHeartbeat(NOW); // muda o banco depois do backup

    await expect(restoreBackup({ url, container, file: backup.file, into: { kind: "empty-target" } })).rejects.toThrow(/não está vazio/);
    await expect(database.listTransactions()).resolves.toHaveLength(1);
    await expect(database.lastHeartbeatAt()).resolves.toEqual(NOW);
  }, 90_000);

  it("rotação: com 1 cópia, o backup novo apaga o anterior (dump e ficha juntos)", async () => {
    await createBackup({ url, container, dir, keep: 1, now: NOW, scratchDatabase: SCRATCH });
    const second = await createBackup({ url, container, dir, keep: 1, now: new Date(NOW.getTime() + 60_000), scratchDatabase: SCRATCH });

    expect(second.pruned).toEqual(["bbdc_test_2026-11-10_18-40-00.dump", "bbdc_test_2026-11-10_18-40-00.json"]);
    expect((await readdir(dir)).sort()).toEqual(["bbdc_test_2026-11-10_18-41-00.dump", "bbdc_test_2026-11-10_18-41-00.json"]);
  }, 120_000);
});
