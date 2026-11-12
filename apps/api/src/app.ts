import { PERMISSIONS_POLICY } from "@bbdc/config";
import {
  auditQuerySchema,
  barsQuerySchema,
  createTransactionSchema,
  idempotencyKeySchema,
  reverseTransactionSchema,
  transactionHistoryQuerySchema,
  transactionIdParamsSchema,
  type Problem,
} from "@bbdc/contracts";
import cookie from "@fastify/cookie";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from "fastify";
import { randomUUID } from "node:crypto";
import {
  GENERIC_LOGIN_FAILURE,
  registerAuth,
  registerSessionRoutes,
  type AuthPort,
} from "./auth/plugin.js";
import { getBars, type BarsReadPort } from "./bars.js";
import { checkHealth, type DatabaseHealthPort } from "./health.js";
import { getPortfolio, type PortfolioReadPort } from "./portfolio.js";
import {
  createTransaction,
  getAuditLogs,
  getCashLedger,
  getTransactionHistory,
  previewTransaction,
  reverseTransaction,
  type LedgerContext,
  type Outcome,
  type TransactionsPort,
} from "./transactions.js";

export interface AppOptions {
  database: DatabaseHealthPort & PortfolioReadPort & BarsReadPort & AuthPort & TransactionsPort;
  logger?: boolean;
  now?: () => Date;
  /** Só dev/teste (`ALLOW_FAKE_QUOTES=true`): a fonte FAKE pode marcar a posição. */
  allowFakeQuotes?: boolean;
}

function sendProblem(
  request: FastifyRequest,
  reply: FastifyReply,
  status: number,
  title: string,
  detail: string,
): FastifyReply {
  const problem: Problem = {
    type: "about:blank",
    title,
    status,
    detail,
    correlationId: request.id,
  };
  return reply.code(status).type("application/problem+json").send(problem);
}

/** Mensagem pt-BR dos erros do Zod (`campo: motivo; …`). */
function issuesText(error: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string }> }): string {
  return error.issues.map((i) => `${i.path.map(String).join(".") || "corpo"}: ${i.message}`).join("; ");
}

/** Monta a API sem abrir porta (testável via `inject`). */
export async function buildApp({
  database,
  logger = false,
  now = () => new Date(),
  allowFakeQuotes = false,
}: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: logger
      ? {
          level: "info",
          redact: ["req.headers.authorization", "req.headers.cookie"],
        }
      : false,
    requestIdLogLabel: "correlationId",
    genReqId: (req) => {
      const incoming = req.headers["x-correlation-id"];
      return typeof incoming === "string" && /^[\w-]{8,64}$/.test(incoming)
        ? incoming
        : randomUUID();
    },
  });

  // A API só serve JSON: nada pode ser carregado nem embutido a partir dela (spec 080). HSTS vale no HTTPS do Tailscale.
  await app.register(helmet, {
    contentSecurityPolicy: {
      useDefaults: false,
      directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] },
    },
    referrerPolicy: { policy: "no-referrer" },
  });
  await app.register(cookie);
  // Limite por IP só onde foi pedido (login); o resto da API é lido a cada 2 s pela tela.
  await app.register(rateLimit, {
    global: false,
    // 429 do limite em pt-BR e genérico, igual ao da espera progressiva (revisão do ticket 19).
    errorResponseBuilder: () => Object.assign(new Error(GENERIC_LOGIN_FAILURE), { statusCode: 429 }),
  });

  app.addHook("onSend", async (request, reply) => {
    reply.header("x-correlation-id", request.id);
    reply.header("permissions-policy", PERMISSIONS_POLICY);
  });

  app.setNotFoundHandler((request, reply) =>
    sendProblem(
      request,
      reply,
      404,
      "Recurso não encontrado",
      `Não existe a rota ${request.method} ${request.url.split("?")[0]}.`,
    ),
  );

  app.setErrorHandler((error: unknown, request, reply) => {
    const code =
      typeof error === "object" && error !== null && "statusCode" in error
        ? error.statusCode
        : undefined;
    const status =
      typeof code === "number" && code >= 400 && code < 500 ? code : 500;
    if (status >= 500) {
      request.log.error({ err: error }, "erro não tratado");
      return sendProblem(
        request,
        reply,
        500,
        "Erro interno",
        "Tente de novo; se persistir, informe o código de correlação.",
      );
    }
    // 429 só vem do limite do login: mesmo título genérico da espera progressiva (ticket 19).
    if (status === 429) return sendProblem(request, reply, 429, "Não foi possível entrar", GENERIC_LOGIN_FAILURE);
    return sendProblem(
      request,
      reply,
      status,
      "Requisição inválida",
      error instanceof Error ? error.message : "Requisição inválida.",
    );
  });

  app.get("/api/v1/health", async (_request, reply) => {
    const result = await checkHealth(database, now());
    reply.header("cache-control", "no-store");
    return reply.code(result.httpStatus).send(result.body);
  });

  // Ticket 19: carteira, barras e sessão só com login; /health e o login ficam abertos.
  const requireSession = await registerAuth(app, {
    database,
    now,
    sendProblem,
  });
  await app.register((scope, _options, done) => {
    scope.addHook("preHandler", requireSession);
    registerSessionRoutes(scope, { database, now });
    registerProtectedRoutes(scope);
    done();
  });

  function registerProtectedRoutes(scope: FastifyInstance): void {
    scope.get("/api/v1/bars", async (request, reply) => {
      const query = barsQuerySchema.safeParse(request.query ?? {});
      if (!query.success) {
        const detail = query.error.issues
          .map((i) => `${i.path.join(".") || "query"}: ${i.message}`)
          .join("; ");
        return sendProblem(request, reply, 400, "Parâmetros inválidos", detail);
      }
      const body = await getBars(database, query.data, now());
      reply.header("cache-control", "no-store");
      return reply.send(body);
    });

    // Ticket 11: lançamentos, estorno e auditoria. Mutações já passam pelo login e pelo CSRF do `requireSession`.
    const ledgerContext = (request: FastifyRequest): LedgerContext => ({
      now: now(),
      actor: `investidor (sessão ${request.authSession?.id.slice(0, 8) ?? "?"})`,
      correlationId: request.id,
    });
    const sendOutcome = <T>(request: FastifyRequest, reply: FastifyReply, outcome: Outcome<T>) => {
      reply.header("cache-control", "no-store");
      return outcome.ok ? reply.code(outcome.status).send(outcome.body) : sendProblem(request, reply, outcome.status, outcome.title, outcome.detail);
    };

    scope.get("/api/v1/transactions", async (request, reply) => {
      const query = transactionHistoryQuerySchema.safeParse(request.query ?? {});
      if (!query.success) return sendProblem(request, reply, 400, "Parâmetros inválidos", issuesText(query.error));
      reply.header("cache-control", "no-store");
      return reply.send(await getTransactionHistory(database, { limit: query.data.limit, cursor: query.data.cursor ?? null }));
    });

    scope.post("/api/v1/transactions/preview", async (request, reply) => {
      const body = createTransactionSchema.safeParse(request.body);
      if (!body.success) return sendProblem(request, reply, 400, "Lançamento inválido", issuesText(body.error));
      return sendOutcome(request, reply, await previewTransaction(database, body.data, now()));
    });

    scope.post("/api/v1/transactions", async (request, reply) => {
      const key = idempotencyKeySchema.safeParse(request.headers["idempotency-key"]);
      if (!key.success) return sendProblem(request, reply, 400, "Idempotency-Key obrigatória", "Envie o cabeçalho Idempotency-Key (8 a 128 caracteres) em todo lançamento.");
      const body = createTransactionSchema.safeParse(request.body);
      if (!body.success) return sendProblem(request, reply, 400, "Lançamento inválido", issuesText(body.error));
      return sendOutcome(request, reply, await createTransaction(database, body.data, key.data, ledgerContext(request)));
    });

    scope.post("/api/v1/transactions/:id/reversal", async (request, reply) => {
      const params = transactionIdParamsSchema.safeParse(request.params);
      if (!params.success) return sendProblem(request, reply, 404, "Lançamento não encontrado", "Esse lançamento não existe.");
      const body = reverseTransactionSchema.safeParse(request.body);
      if (!body.success) return sendProblem(request, reply, 400, "Estorno inválido", issuesText(body.error));
      return sendOutcome(request, reply, await reverseTransaction(database, params.data.id, body.data.reason, ledgerContext(request)));
    });

    scope.get("/api/v1/cash-ledger", async (_request, reply) => {
      reply.header("cache-control", "no-store");
      return reply.send(await getCashLedger(database));
    });

    scope.get("/api/v1/audit-logs", async (request, reply) => {
      const query = auditQuerySchema.safeParse(request.query ?? {});
      if (!query.success) return sendProblem(request, reply, 400, "Parâmetros inválidos", issuesText(query.error));
      reply.header("cache-control", "no-store");
      return reply.send(await getAuditLogs(database, query.data.limit));
    });

    scope.get("/api/v1/portfolio", async (_request, reply) => {
      const body = await getPortfolio(database, now(), { allowFakeQuotes });
      // Carteira é dado pessoal: nunca em cache compartilhado nem reaproveitada sem revalidar.
      reply.header("cache-control", "no-store");
      return reply.send(body);
    });
  }

  return app;
}
