import { loadRootEnvFile } from "@bbdc/config";

/** URL do banco descartável de testes; nunca o banco de desenvolvimento. */
export function testDatabaseUrl(): string {
  loadRootEnvFile();
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL ausente no .env (modelo em .env.example).");
  if (!/\/bbdc_test(\?|$)/.test(url)) throw new Error("TEST_DATABASE_URL precisa apontar para o banco bbdc_test.");
  return url;
}
