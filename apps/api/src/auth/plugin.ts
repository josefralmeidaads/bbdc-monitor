import { loginRequestSchema, type SessionResponse } from "@bbdc/contracts";
import type { ActiveSession, NewSession, StoredCredential } from "@bbdc/database";
import { hash, verify } from "@node-rs/argon2";
import type { FastifyInstance, FastifyReply, FastifyRequest, preHandlerAsyncHookHandler } from "fastify";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { lockoutAfter } from "./lockout.js";

/** O que o login precisa do banco; o `Database` de @bbdc/database a satisfaz estruturalmente. */
export interface AuthPort {
  getCredential(): Promise<StoredCredential | null>;
  registerLoginFailure(now: Date, lockoutFor: (failures: number) => number): Promise<void>;
  resetLoginFailures(now: Date): Promise<void>;
  createSession(session: NewSession): Promise<void>;
  findActiveSession(tokenHash: string, now: Date): Promise<ActiveSession | null>;
  renewSession(id: string, now: Date, expiresAt: Date): Promise<void>;
  revokeSession(id: string, now: Date): Promise<void>;
}

/** `__Host-`: o navegador só aceita com `Secure`, `Path=/` e sem `Domain` (não vaza para subdomínios). */
export const SESSION_COOKIE = "__Host-bbdc_session";
/** 30 dias renovando com o uso (decisão do investidor de 10/11/2026). */
const SESSION_TTL_MS = 30 * 86_400_000;
/** Renova no máximo 1×/hora: a tela consulta a cada 2 s e não precisa gravar a cada consulta. */
const RENEW_AFTER_MS = 3_600_000;
const MUTATIONS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
export const GENERIC_LOGIN_FAILURE = "Senha incorreta ou acesso pausado. Tente de novo.";
/** Spec 080: 5 tentativas por minuto por IP (atrás do proxy do Vite/Tailscale, todos chegam como 127.0.0.1). */
export const LOGIN_RATE_LIMIT = { max: 5, timeWindow: "1 minute" } as const;

const newToken = () => randomBytes(32).toString("base64url"); // 43 caracteres
const sha256 = (token: string) => createHash("sha256").update(token).digest("hex");
function sameToken(given: string | undefined, expected: string): boolean {
  if (!given) return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

declare module "fastify" {
  interface FastifyRequest {
    /** Sessão conferida pelo `requireSession` (rotas protegidas). */
    authSession: ActiveSession | null;
  }
}

type SendProblem = (request: FastifyRequest, reply: FastifyReply, status: number, title: string, detail: string) => FastifyReply;

export interface AuthOptions {
  database: AuthPort;
  now: () => Date;
  sendProblem: SendProblem;
}

/**
 * Login single-user (ticket 19, spec 080): senha Argon2id, sessão por cookie `HttpOnly; Secure; SameSite=Strict`,
 * CSRF pelo token da sessão no cabeçalho `x-csrf-token`, espera progressiva. Devolve o hook das rotas protegidas.
 */
export async function registerAuth(app: FastifyInstance, { database, now, sendProblem }: AuthOptions): Promise<preHandlerAsyncHookHandler> {
  // Mesmo trabalho com ou sem senha cadastrada: o tempo de resposta não revela se ela existe.
  const placeholderHash = await hash(newToken());
  app.decorateRequest("authSession", null);

  const setSessionCookie = (reply: FastifyReply, token: string, maxAgeMs: number) => reply.setCookie(SESSION_COOKIE, token, { ...cookieOptions, maxAge: Math.floor(maxAgeMs / 1000) });

  app.post("/api/v1/auth/login", { config: { rateLimit: LOGIN_RATE_LIMIT } }, async (request, reply) => {
    reply.header("cache-control", "no-store");
    const body = loginRequestSchema.safeParse(request.body);
    if (!body.success) return sendProblem(request, reply, 400, "Requisição inválida", "Envie só a senha do BBDC Monitor.");
    const at = now();
    const credential = await database.getCredential();
    if (credential?.lockedUntil && credential.lockedUntil > at) {
      reply.header("retry-after", String(Math.ceil((credential.lockedUntil.getTime() - at.getTime()) / 1000)));
      return sendProblem(request, reply, 429, "Não foi possível entrar", GENERIC_LOGIN_FAILURE);
    }
    const valid = await verify(credential?.passwordHash ?? placeholderHash, body.data.password).catch(() => false);
    if (!credential || !valid) {
      if (credential) await database.registerLoginFailure(at, lockoutAfter);
      return sendProblem(request, reply, 401, "Não foi possível entrar", GENERIC_LOGIN_FAILURE);
    }
    await database.resetLoginFailures(at);
    // Entrar de novo no mesmo aparelho encerra a sessão anterior (nada de sessão órfã por 30 dias).
    const previous = request.cookies[SESSION_COOKIE];
    const old = previous ? await database.findActiveSession(sha256(previous), at) : null;
    if (old) await database.revokeSession(old.id, at);
    const token = newToken();
    const session = { csrfToken: newToken(), expiresAt: new Date(at.getTime() + SESSION_TTL_MS) };
    await database.createSession({ tokenHash: sha256(token), csrfToken: session.csrfToken, now: at, expiresAt: session.expiresAt });
    setSessionCookie(reply, token, SESSION_TTL_MS);
    request.log.info({}, "login aceito");
    return reply.send(sessionBody(session));
  });

  const requireSession: preHandlerAsyncHookHandler = async function (request, reply) {
    const at = now();
    const token = request.cookies[SESSION_COOKIE];
    const session = token ? await database.findActiveSession(sha256(token), at) : null;
    if (!token || !session) {
      reply.header("cache-control", "no-store");
      return sendProblem(request, reply, 401, "Sessão necessária", "Entre com a senha do BBDC Monitor para ver a carteira.");
    }
    let current = session;
    if (at.getTime() - session.lastSeenAt.getTime() >= RENEW_AFTER_MS) {
      current = { ...session, lastSeenAt: at, expiresAt: new Date(at.getTime() + SESSION_TTL_MS) };
      await database.renewSession(session.id, at, current.expiresAt);
      setSessionCookie(reply, token, SESSION_TTL_MS);
    }
    if (MUTATIONS.has(request.method)) {
      const header = request.headers["x-csrf-token"];
      if (!sameToken(typeof header === "string" ? header : undefined, current.csrfToken)) {
        return sendProblem(request, reply, 403, "Ação recusada", "Recarregue a página e tente de novo.");
      }
    }
    request.authSession = current;
  };

  return requireSession;
}

const cookieOptions = { httpOnly: true, secure: true, sameSite: "strict", path: "/" } as const;
function clearSessionCookie(reply: FastifyReply): void {
  reply.setCookie(SESSION_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
const sessionBody = (session: { csrfToken: string; expiresAt: Date }): SessionResponse => ({ csrfToken: session.csrfToken, expiresAt: session.expiresAt.toISOString() });

/** Rotas da sessão que exigem login (registradas dentro do escopo protegido). */
export function registerSessionRoutes(scope: FastifyInstance, { database, now }: Pick<AuthOptions, "database" | "now">): void {
  scope.get("/api/v1/auth/session", async (request, reply) => {
    reply.header("cache-control", "no-store");
    const session = request.authSession!;
    return reply.send(sessionBody(session));
  });

  scope.post("/api/v1/auth/logout", async (request, reply) => {
    await database.revokeSession(request.authSession!.id, now());
    clearSessionCookie(reply);
    return reply.code(204).send();
  });
}

