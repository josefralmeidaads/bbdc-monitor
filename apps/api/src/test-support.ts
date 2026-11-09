import { loadRootEnvFile, parseEnv, testDatabaseEnvSchema } from "@bbdc/config";

/** URL do banco descartável de testes (validada pelo schema: só bbdc_test). */
export function testDatabaseUrl(): string {
  loadRootEnvFile();
  return parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL;
}
