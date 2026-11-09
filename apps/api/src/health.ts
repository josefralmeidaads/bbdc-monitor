import type { HealthResponse } from "@bbdc/contracts";

/** Porta mínima de que o health precisa; o `Database` de @bbdc/database a satisfaz estruturalmente. */
export interface DatabaseHealthPort {
  ping(): Promise<{ status: "up"; latencyMs: number } | { status: "down"; message: string }>;
  lastHeartbeatAt(): Promise<Date | null>;
  lastQuoteCollection(): Promise<{ status: "succeeded" | "failed"; finishedAt: Date; error: string | null } | null>;
}

export interface HealthResult {
  httpStatus: 200 | 503;
  body: HealthResponse;
}

export async function checkHealth(database: DatabaseHealthPort, now: Date): Promise<HealthResult> {
  const ping = await database.ping();
  if (ping.status === "down") {
    return {
      httpStatus: 503,
      body: {
        status: "degraded",
        checkedAt: now.toISOString(),
        checks: {
          database: { status: "down", latencyMs: null, message: ping.message },
          worker: { lastHeartbeatAt: null },
          quotes: { lastCollection: null },
        },
      },
    };
  }
  const [heartbeat, collection] = await Promise.all([database.lastHeartbeatAt(), database.lastQuoteCollection()]);
  return {
    httpStatus: 200,
    body: {
      status: "ok",
      checkedAt: now.toISOString(),
      checks: {
        database: { status: "up", latencyMs: ping.latencyMs, message: null },
        worker: { lastHeartbeatAt: heartbeat?.toISOString() ?? null },
        quotes: {
          lastCollection: collection
            ? { status: collection.status, at: collection.finishedAt.toISOString(), message: collection.error }
            : null,
        },
      },
    },
  };
}
