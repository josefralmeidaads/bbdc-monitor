import type { HealthResponse } from "@bbdc/contracts";

/** Portas que o caso de uso de health precisa; a infraestrutura (TypeORM) fica do lado de fora. */
export interface HealthDependencies {
  pingDatabase(): Promise<void>;
  lastHeartbeatAt(): Promise<Date | null>;
  describeDatabaseError(error: unknown): string;
  now(): Date;
}

export interface HealthResult {
  httpStatus: 200 | 503;
  body: HealthResponse;
}

export async function checkHealth(deps: HealthDependencies): Promise<HealthResult> {
  const started = performance.now();
  try {
    await deps.pingDatabase();
  } catch (error) {
    return {
      httpStatus: 503,
      body: {
        status: "degraded",
        checkedAt: deps.now().toISOString(),
        checks: {
          database: { status: "down", latencyMs: null, message: deps.describeDatabaseError(error) },
          worker: { lastHeartbeatAt: null },
        },
      },
    };
  }
  const latencyMs = Math.round(performance.now() - started);
  const heartbeat = await deps.lastHeartbeatAt();
  return {
    httpStatus: 200,
    body: {
      status: "ok",
      checkedAt: deps.now().toISOString(),
      checks: {
        database: { status: "up", latencyMs, message: null },
        worker: { lastHeartbeatAt: heartbeat?.toISOString() ?? null },
      },
    },
  };
}
