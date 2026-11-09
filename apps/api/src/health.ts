import type { HealthResponse } from "@bbdc/contracts";

/** Porta mínima de que o health precisa; o `Database` de @bbdc/database a satisfaz estruturalmente. */
export interface DatabaseHealthPort {
  ping(): Promise<{ status: "up"; latencyMs: number } | { status: "down"; message: string }>;
  lastHeartbeatAt(): Promise<Date | null>;
  lastQuoteCollection(): Promise<CollectionRun | null>;
  lastRealtimeCollection(): Promise<CollectionRun | null>;
}

interface CollectionRun {
  status: "succeeded" | "failed";
  finishedAt: Date;
  error: string | null;
}

const toDto = (run: CollectionRun | null) => (run ? { status: run.status, at: run.finishedAt.toISOString(), message: run.error } : null);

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
          quotes: { lastCollection: null, realtime: null },
        },
      },
    };
  }
  const [heartbeat, collection, realtime] = await Promise.all([
    database.lastHeartbeatAt(),
    database.lastQuoteCollection(),
    database.lastRealtimeCollection(),
  ]);
  return {
    httpStatus: 200,
    body: {
      status: "ok",
      checkedAt: now.toISOString(),
      checks: {
        database: { status: "up", latencyMs: ping.latencyMs, message: null },
        worker: { lastHeartbeatAt: heartbeat?.toISOString() ?? null },
        quotes: { lastCollection: toDto(collection), realtime: toDto(realtime) },
      },
    },
  };
}
