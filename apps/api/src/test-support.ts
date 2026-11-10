import type { Database } from "@bbdc/database";
import { hash } from "@node-rs/argon2";
import type { FastifyInstance } from "fastify";
import { loadRootEnvFile, parseEnv, testDatabaseEnvSchema } from "@bbdc/config";

/** URL do banco descartável de testes (validada pelo schema: só bbdc_test). */
export function testDatabaseUrl(): string {
  loadRootEnvFile();
  return parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL;
}

/** Senha só de teste (banco bbdc_test, nunca a do investidor). */
export const TEST_PASSWORD = "senha-de-teste-123";

/** Cadastra a senha de teste e entra: devolve o cabeçalho `cookie` da sessão (ticket 19). */
export async function signIn(app: FastifyInstance, database: Database): Promise<string> {
  await database.setPasswordHash(await hash(TEST_PASSWORD), new Date());
  const response = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { password: TEST_PASSWORD } });
  if (response.statusCode !== 200) throw new Error(`login de teste falhou: ${response.statusCode}`);
  const cookie = ([] as string[]).concat(response.headers["set-cookie"] ?? []).find((c) => c.startsWith("__Host-bbdc_session="));
  return cookie!.split(";")[0]!;
}
