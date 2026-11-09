import { z } from "zod";

/** Contrato público de `GET /api/v1/health` (spec 050). Sem segredos nem detalhes de conexão. */
export const healthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  checkedAt: z.iso.datetime(),
  checks: z.object({
    database: z.object({
      status: z.enum(["up", "down"]),
      latencyMs: z.number().int().nonnegative().nullable(),
      message: z.string().nullable(),
    }),
    worker: z.object({
      lastHeartbeatAt: z.iso.datetime().nullable(),
    }),
  }),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
