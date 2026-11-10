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

  it("cotações no health = só o estado do MT5 (brapi removida em 10/11/2026)", async () => {
    const app = await buildApp({ database });

    const raw = (await app.inject({ method: "GET", url: "/api/v1/health" })).json<{ checks: { quotes: Record<string, unknown> } }>();

    expect(raw.checks.quotes).toEqual({ realtime: null }); // MT5 nunca ligado neste banco de teste
    await app.close();
  });

  it("mostra o último estado do MT5 (ADR-0010)", async () => {
    await database.recordRealtimeCollection({
      status: "failed",
      startedAt: new Date("2026-11-10T14:00:05.000Z"),
      finishedAt: new Date("2026-11-10T14:00:05.000Z"),
      error: "MT5 sem resposta (terminal fechado, deslogado ou ponte desligada): a tela mostra a última cotação gravada.",
    });
    const app = await buildApp({ database });

    const body = healthResponseSchema.parse((await app.inject({ method: "GET", url: "/api/v1/health" })).json());

    expect(body.checks.quotes.realtime).toEqual({
      status: "failed",
      at: "2026-11-10T14:00:05.000Z",
      message: "MT5 sem resposta (terminal fechado, deslogado ou ponte desligada): a tela mostra a última cotação gravada.",
    });
    await app.close();
  });
});
