import type { Database } from "@bbdc/database";
import { hash } from "@node-rs/argon2";
import type { FastifyInstance } from "fastify";
import { loadRootEnvFile, parseEnv, testDatabaseEnvSchema } from "@bbdc/config";
import { SESSION_COOKIE } from "./auth/plugin.js";

/** URL do banco descartável de testes (validada pelo schema: só bbdc_test). */
export function testDatabaseUrl(): string {
  loadRootEnvFile();
  return parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL;
}

/** Senha só de teste (banco bbdc_test, nunca a do investidor). */
export const TEST_PASSWORD = "senha-de-teste-123";

/** Cabeçalho `cookie` da sessão a partir do `set-cookie` do login ("" se não veio). */
export function sessionCookieOf(response: { headers: Record<string, unknown> }): string {
  const raw = ([] as string[]).concat((response.headers["set-cookie"] as string | string[] | undefined) ?? []).find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  return raw ? raw.split(";")[0]! : "";
}

/** Cadastra a senha de teste e entra: devolve o cabeçalho `cookie` da sessão (ticket 19). */
export async function signIn(app: FastifyInstance, database: Database): Promise<string> {
  await database.setPasswordHash(await hash(TEST_PASSWORD), new Date());
  const response = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { password: TEST_PASSWORD } });
  if (response.statusCode !== 200) throw new Error(`login de teste falhou: ${response.statusCode}`);
  return sessionCookieOf(response);
}
