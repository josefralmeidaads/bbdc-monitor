import { barsQuerySchema, type Problem } from "@bbdc/contracts";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import { randomUUID } from "node:crypto";
import { getBars, type BarsReadPort } from "./bars.js";
import { checkHealth, type DatabaseHealthPort } from "./health.js";
import { getPortfolio, type PortfolioReadPort } from "./portfolio.js";

export interface AppOptions {
  database: DatabaseHealthPort & PortfolioReadPort & BarsReadPort;
  logger?: boolean;
  now?: () => Date;
  /** Só dev/teste (`ALLOW_FAKE_QUOTES=true`): a fonte FAKE pode marcar a posição. */
  allowFakeQuotes?: boolean;
}

const SECURITY_HEADERS = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  // A API só serve JSON: nada pode ser carregado nem embutido a partir dela (spec 080).
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
} as const;

function sendProblem(request: FastifyRequest, reply: FastifyReply, status: number, title: string, detail: string): FastifyReply {
  const problem: Problem = { type: "about:blank", title, status, detail, correlationId: request.id };
  return reply.code(status).type("application/problem+json").send(problem);
}

/** Monta a API sem abrir porta (testável via `inject`). */
export async function buildApp({ database, logger = false, now = () => new Date(), allowFakeQuotes = false }: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: logger ? { level: "info", redact: ["req.headers.authorization", "req.headers.cookie"] } : false,
    requestIdLogLabel: "correlationId",
    genReqId: (req) => {
      const incoming = req.headers["x-correlation-id"];
      return typeof incoming === "string" && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
    },
  });

  app.addHook("onSend", async (request, reply) => {
    reply.header("x-correlation-id", request.id);
    reply.headers(SECURITY_HEADERS);
  });

  app.setNotFoundHandler((request, reply) =>
    sendProblem(request, reply, 404, "Recurso não encontrado", `Não existe a rota ${request.method} ${request.url.split("?")[0]}.`),
  );

  app.setErrorHandler((error: unknown, request, reply) => {
    const code = typeof error === "object" && error !== null && "statusCode" in error ? error.statusCode : undefined;
    const status = typeof code === "number" && code >= 400 && code < 500 ? code : 500;
    if (status >= 500) {
      request.log.error({ err: error }, "erro não tratado");
      return sendProblem(request, reply, 500, "Erro interno", "Tente de novo; se persistir, informe o código de correlação.");
    }
    return sendProblem(request, reply, status, "Requisição inválida", error instanceof Error ? error.message : "Requisição inválida.");
  });

  app.get("/api/v1/health", async (_request, reply) => {
    const result = await checkHealth(database, now());
    reply.header("cache-control", "no-store");
    return reply.code(result.httpStatus).send(result.body);
  });

  app.get("/api/v1/bars", async (request, reply) => {
    const query = barsQuerySchema.safeParse(request.query ?? {});
    if (!query.success) {
      const detail = query.error.issues.map((i) => `${i.path.join(".") || "query"}: ${i.message}`).join("; ");
      return sendProblem(request, reply, 400, "Parâmetros inválidos", detail);
    }
    const body = await getBars(database, query.data, now());
    reply.header("cache-control", "no-store");
    return reply.send(body);
  });

  app.get("/api/v1/portfolio", async (_request, reply) => {
    const body = await getPortfolio(database, now(), { allowFakeQuotes });
    // Carteira é dado pessoal: nunca em cache compartilhado nem reaproveitada sem revalidar.
    reply.header("cache-control", "no-store");
    return reply.send(body);
  });

  return app;
}
