import { z } from "zod";

/** Erro público no formato RFC 9457 (`application/problem+json`), spec 050. */
export const problemSchema = z.object({
  type: z.string(),
  title: z.string(),
  status: z.number().int().min(400).max(599),
  detail: z.string(),
  correlationId: z.string(),
});

export type Problem = z.infer<typeof problemSchema>;
