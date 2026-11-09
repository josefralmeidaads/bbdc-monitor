import { describeDatabaseError, lastHeartbeatAt, type DataSource } from "@bbdc/database";
import Fastify, { type FastifyInstance } from "fastify";
import { randomUUID } from "node:crypto";
import { checkHealth } from "./health.js";

export interface AppOptions {
  dataSource: DataSource;
  logger?: boolean;
  now?: () => Date;
}

/** Monta a API sem abrir porta (testável via `inject`). */
export async function buildApp({ dataSource, logger = false, now = () => new Date() }: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: logger ? { level: "info", redact: ["req.headers.authorization", "req.headers.cookie"] } : false,
    genReqId: (req) => {
      const incoming = req.headers["x-correlation-id"];
      return typeof incoming === "string" && /^[\w-]{8,64}$/.test(incoming) ? incoming : randomUUID();
    },
  });

  app.addHook("onSend", async (request, reply) => {
    reply.header("x-correlation-id", request.id);
    reply.header("x-content-type-options", "nosniff");
    reply.header("referrer-policy", "no-referrer");
  });

  app.get("/api/v1/health", async (_request, reply) => {
    const result = await checkHealth({
      pingDatabase: async () => {
        if (!dataSource.isInitialized) await dataSource.initialize();
        await dataSource.query("SELECT 1");
      },
      lastHeartbeatAt: () => lastHeartbeatAt(dataSource),
      describeDatabaseError,
      now,
    });
    reply.header("cache-control", "no-store");
    return reply.code(result.httpStatus).send(result.body);
  });

  return app;
}
