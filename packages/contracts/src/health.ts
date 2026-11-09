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
    /** Última coleta de cotações (ticket 09). Falha de coleta é aviso: não torna o status `degraded`. */
    quotes: z.object({
      lastCollection: z
        .object({
          status: z.enum(["succeeded", "failed"]),
          at: z.iso.datetime(),
          /** Motivo em pt-BR (sem token nem detalhes internos); `null` em sucesso. */
          message: z.string().nullable(),
        })
        .nullable(),
    }),
  }),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
