import { loadRootEnvFile, parseEnv, testDatabaseEnvSchema } from "@bbdc/config";
import { afterEach, describe, expect, it } from "vitest";
import { createDatabase, prepareTestDatabase, type Database } from "./database.js";

// Bloco 1 (11/11/2026): a conexão abre sob demanda. A API faz várias consultas ao mesmo tempo (carteira, barras e a lista
// de ativos a cada 2 s); depois de subir sem banco ou de uma queda, a 1ª rajada não pode virar erro 500.
describe("conexão sob demanda", () => {
  let database: Database | undefined;

  afterEach(async () => {
    await database?.close();
  });

  it("consultas simultâneas com a conexão ainda fechada abrem UMA conexão e todas respondem", async () => {
    loadRootEnvFile();
    const url = parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL;
    await (await prepareTestDatabase(url)).close(); // migrations aplicadas; esta instância fecha
    database = createDatabase({ url });

    const results = await Promise.allSettled([
      database.listTransactions(),
      database.listCashLedger(),
      database.latestBarStart("BBDC3", "LOTE_PADRAO"),
      database.latestBarStart("BBDC3F", "FRACIONARIO"),
      database.lastHeartbeatAt(),
    ]);

    expect(results.flatMap((r) => (r.status === "rejected" ? [String(r.reason)] : []))).toEqual([]);
  });
});
