import { healthResponseSchema } from "@bbdc/contracts";
import { prepareTestDatabase, type Database } from "@bbdc/database";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { testDatabaseUrl } from "./test-support.js";

describe("GET /api/v1/health", () => {
  let database: Database;

  beforeAll(async () => {
    database = await prepareTestDatabase(testDatabaseUrl());
  });

  afterAll(async () => {
    await database?.close();
  });

  it("responde 200 e banco 'up' quando o PostgreSQL atende", async () => {
    const app = await buildApp({ database });

    const response = await app.inject({ method: "GET", url: "/api/v1/health" });

    expect(response.statusCode).toBe(200);
    const body = healthResponseSchema.parse(response.json());
    expect(body.status).toBe("ok");
    expect(body.checks.database.status).toBe("up");
    expect(body.checks.database.latencyMs).toBeGreaterThanOrEqual(0);
    await app.close();
  });

  it("mostra o último sinal (heartbeat) registrado pelo worker", async () => {
    await database.recordHeartbeat(new Date("2026-11-09T21:00:00.000Z"));
    await database.recordHeartbeat(new Date("2026-11-09T21:30:00.000Z"));
    const app = await buildApp({ database });

    const response = await app.inject({ method: "GET", url: "/api/v1/health" });

    expect(healthResponseSchema.parse(response.json()).checks.worker.lastHeartbeatAt).toBe("2026-11-09T21:30:00.000Z");
    await app.close();
  });

  it("mostra a última coleta de cotações com o motivo em pt-BR (ticket 09)", async () => {
    const app = await buildApp({ database });
    const before = healthResponseSchema.parse((await app.inject({ method: "GET", url: "/api/v1/health" })).json());
    expect(before.checks.quotes.lastCollection).toBeNull();

    await database.recordQuoteCollection({
      status: "failed",
      startedAt: new Date("2026-11-09T21:00:00.000Z"),
      finishedAt: new Date("2026-11-09T21:00:01.000Z"),
      error: "BRAPI_TOKEN ausente no .env: coleta de cotações desligada.",
    });
    const after = healthResponseSchema.parse((await app.inject({ method: "GET", url: "/api/v1/health" })).json());

    expect(after.status).toBe("ok"); // coleta parada não derruba a API: é aviso, não indisponibilidade
    expect(after.checks.quotes.lastCollection).toEqual({
      status: "failed",
      at: "2026-11-09T21:00:01.000Z",
      message: "BRAPI_TOKEN ausente no .env: coleta de cotações desligada.",
    });
    await app.close();
  });
});
