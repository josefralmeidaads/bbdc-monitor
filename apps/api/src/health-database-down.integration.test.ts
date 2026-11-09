import { healthResponseSchema } from "@bbdc/contracts";
import { createDatabase } from "@bbdc/database";
import { describe, expect, it } from "vitest";
import { buildApp } from "./app.js";

describe("GET /api/v1/health com PostgreSQL inacessível", () => {
  it("responde 503, banco 'down' e mensagem amigável sem vazar a URL de conexão", async () => {
    const unreachableUrl = "postgres://bbdc:senha-que-nao-pode-vazar@127.0.0.1:1/bbdc_inexistente";
    const database = createDatabase({ url: unreachableUrl, connectTimeoutMs: 500 });
    const app = await buildApp({ database });

    const response = await app.inject({ method: "GET", url: "/api/v1/health" });

    expect(response.statusCode).toBe(503);
    const body = healthResponseSchema.parse(response.json());
    expect(body.status).toBe("degraded");
    expect(body.checks.database).toEqual({
      status: "down",
      latencyMs: null,
      message: "PostgreSQL recusou a conexão (o container está parado?). Rode `pnpm db:up`.",
    });
    expect(response.body).not.toContain("senha-que-nao-pode-vazar");
    expect(response.body).not.toContain("127.0.0.1:1");
    expect(response.headers["cache-control"]).toBe("no-store");
    await app.close();
    await database.close();
  });
});
