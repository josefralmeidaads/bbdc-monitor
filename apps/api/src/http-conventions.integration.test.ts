import { problemSchema } from "@bbdc/contracts";
import { describe, expect, it } from "vitest";
import { buildApp } from "./app.js";

const idleDatabase = {
  ping: () => Promise.resolve({ status: "down" as const, message: "não usado neste teste" }),
  lastHeartbeatAt: () => Promise.resolve(null),
  lastRealtimeCollection: () => Promise.resolve(null),
  listTransactions: () => Promise.resolve([]),
  listCashLedger: () => Promise.resolve([]),
  latestEligibleQuote: () => Promise.resolve(null),
  latestBarStart: () => Promise.resolve(null),
  listBars: () => Promise.resolve({ source: null, bars: [] }),
  lastCloseBefore: () => Promise.resolve(null),
  sessionDeals: () => Promise.resolve(null),
  getCredential: () => Promise.resolve(null),
  registerLoginFailure: () => Promise.resolve(),
  resetLoginFailures: () => Promise.resolve(),
  createSession: () => Promise.resolve(),
  findActiveSession: () => Promise.resolve(null),
  renewSession: () => Promise.resolve(),
  revokeSession: () => Promise.resolve(),
  writeLedger: () => Promise.reject(new Error("sem banco")),
  listTransactionHistory: () => Promise.resolve({ rows: [], nextCursor: null }),
  listCashEntries: () => Promise.resolve([]),
  listAuditLogs: () => Promise.resolve([]),
};

describe("convenções HTTP da API (spec 050 / spec 080)", () => {
  it("rota inexistente responde 404 em application/problem+json com o mesmo correlationId do cabeçalho", async () => {
    const app = await buildApp({ database: idleDatabase });

    const response = await app.inject({
      method: "GET",
      url: "/api/v1/nao-existe?token=nao-ecoar",
      headers: { "x-correlation-id": "teste-correlacao-0001" },
    });

    expect(response.statusCode).toBe(404);
    expect(response.headers["content-type"]).toMatch(/^application\/problem\+json/);
    expect(response.headers["x-correlation-id"]).toBe("teste-correlacao-0001");
    const problem = problemSchema.parse(response.json());
    expect(problem).toMatchObject({ status: 404, title: "Recurso não encontrado", correlationId: "teste-correlacao-0001" });
    expect(response.body).not.toContain("nao-ecoar");
    await app.close();
  });

  it("envia cabeçalhos de segurança em toda resposta", async () => {
    const app = await buildApp({ database: idleDatabase });

    const response = await app.inject({ method: "GET", url: "/api/v1/health" });

    expect(response.headers).toMatchObject({ "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" });
    // Gerado pelo helmet (ticket 19): a API não carrega nem deixa embutir nada.
    expect(response.headers["content-security-policy"]).toBe("default-src 'none';frame-ancestors 'none'");
    expect(response.headers["permissions-policy"]).toBe("camera=(), microphone=(), geolocation=()");
    await app.close();
  });
});
