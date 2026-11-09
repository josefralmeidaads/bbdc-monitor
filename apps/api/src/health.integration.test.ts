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
});
