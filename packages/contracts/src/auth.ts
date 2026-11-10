import { z } from "zod";

/** `POST /api/v1/auth/login` (ticket 19). Só a senha do BBDC Monitor — nunca credencial da XP. */
export const loginRequestSchema = z.object({ password: z.string().min(1).max(256) }).strict();
export type LoginRequest = z.infer<typeof loginRequestSchema>;

/**
 * Resposta do login e de `GET /api/v1/auth/session`. O token da sessão vai só no cookie `HttpOnly`
 * (nunca no corpo nem no `localStorage`); o corpo traz o token CSRF para o cabeçalho `x-csrf-token`.
 */
export const sessionResponseSchema = z.object({
  csrfToken: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  expiresAt: z.iso.datetime(),
});
export type SessionResponse = z.infer<typeof sessionResponseSchema>;
