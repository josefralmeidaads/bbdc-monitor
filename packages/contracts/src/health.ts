import { z } from "zod";

const collectionRunSchema = z.object({
  status: z.enum(["succeeded", "failed"]),
  at: z.iso.datetime(),
  /** Motivo em pt-BR (sem token nem detalhes internos); `null` em sucesso. */
  message: z.string().nullable(),
});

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
    /** Coletas de cotação. Falha de coleta é aviso: não torna o status `degraded`. */
    quotes: z.object({
      /** brapi a cada 15 min (ticket 09). */
      lastCollection: collectionRunSchema.nullable(),
      /** MT5 da corretora a cada 5 s (ADR-0010): último estado (conectou/caiu); `null` = nunca ligado. */
      realtime: collectionRunSchema.nullable(),
    }),
  }),
});

export type HealthResponse = z.infer<typeof healthResponseSchema>;
