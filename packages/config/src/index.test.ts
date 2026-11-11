import { describe, expect, it } from "vitest";
import { apiEnvSchema, InvalidEnvError, parseEnv, testDatabaseEnvSchema, workerEnvSchema } from "./index.js";

describe("parseEnv", () => {
  it("converte e tipa as variáveis da API, aplicando os padrões", () => {
    const env = parseEnv(apiEnvSchema, { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev", API_PORT: "4000" });

    expect(env).toEqual({ DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev", API_HOST: "127.0.0.1", API_PORT: 4000, ALLOW_FAKE_QUOTES: false });
  });

  it("usa a porta 3341 por padrão: a 3333 é do ZELO_SECURITY_IA, cujo Funnel (internet) aponta /publico para ela", () => {
    const env = parseEnv(apiEnvSchema, { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev" });

    expect(env.API_PORT).toBe(3341);
  });

  it("aponta o nome da variável inválida sem repetir o valor (que pode ser segredo)", () => {
    const secret = "mysql://root:senha-super-secreta@db/prod";

    const attempt = () => parseEnv(apiEnvSchema, { DATABASE_URL: secret, API_PORT: "porta" });

    expect(attempt).toThrow(InvalidEnvError);
    try {
      attempt();
    } catch (error) {
      const message = (error as InvalidEnvError).message;
      expect(message).toContain("DATABASE_URL");
      expect(message).toContain("API_PORT");
      expect(message).not.toContain("senha-super-secreta");
    }
  });

  it("MT5_ENABLED vazio no .env vale o padrão (ligado); 0/off/no desligam como no dev.mjs", () => {
    const base = { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev" };

    expect(parseEnv(workerEnvSchema, { ...base, MT5_ENABLED: "" }).MT5_ENABLED).toBe(true);
    for (const off of ["false", "0", "off", "no"]) expect(parseEnv(workerEnvSchema, { ...base, MT5_ENABLED: off }).MT5_ENABLED).toBe(false);
  });

  it("backup (ticket 29): vazio no .env = 14 cópias na pasta padrão, contêiner do compose; nome de contêiner estranho é recusado", () => {
    const base = { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev" };

    expect(parseEnv(workerEnvSchema, { ...base, BACKUP_DIR: "", BACKUP_KEEP: "" })).toMatchObject({ BACKUP_DIR: undefined, BACKUP_KEEP: 14, POSTGRES_CONTAINER: "bbdc-monitor-postgres-1" });
    expect(parseEnv(workerEnvSchema, { ...base, BACKUP_KEEP: "30" }).BACKUP_KEEP).toBe(30);
    expect(() => parseEnv(workerEnvSchema, { ...base, BACKUP_KEEP: "0" })).toThrow(/BACKUP_KEEP/);
    expect(() => parseEnv(workerEnvSchema, { ...base, POSTGRES_CONTAINER: "x; rm -rf /" })).toThrow(/POSTGRES_CONTAINER/);
  });

  it("MT5 ligado por padrão (fonte padrão desde 10/11/2026); ponte só em 127.0.0.1; servidor da corretora em UTC−3 (ADR-0010)", () => {
    const base = { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev" };

    expect(parseEnv(workerEnvSchema, base)).toMatchObject({ MT5_ENABLED: true, MT5_BRIDGE_URL: "http://127.0.0.1:3340", MT5_SERVER_UTC_OFFSET_HOURS: -3 });
    expect(parseEnv(workerEnvSchema, { ...base, MT5_ENABLED: "false", MT5_SERVER_UTC_OFFSET_HOURS: "0" })).toMatchObject({
      MT5_ENABLED: false,
      MT5_SERVER_UTC_OFFSET_HOURS: 0,
    });
    expect(() => parseEnv(workerEnvSchema, { ...base, MT5_BRIDGE_URL: "http://192.168.0.10:3340" })).toThrow(/MT5_BRIDGE_URL/);
  });

  it("recusa banco de testes que não seja o bbdc_test", () => {
    expect(() => parseEnv(testDatabaseEnvSchema, { TEST_DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev" })).toThrow(
      /TEST_DATABASE_URL: precisa apontar para o banco descartável bbdc_test/,
    );
  });
});
