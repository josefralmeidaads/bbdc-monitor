import { describe, expect, it } from "vitest";
import { apiEnvSchema, InvalidEnvError, parseEnv, testDatabaseEnvSchema, workerEnvSchema } from "./index.js";

describe("parseEnv", () => {
  it("converte e tipa as variáveis da API, aplicando os padrões", () => {
    const env = parseEnv(apiEnvSchema, { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev", API_PORT: "4000" });

    expect(env).toEqual({ DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev", API_HOST: "127.0.0.1", API_PORT: 4000, ALLOW_FAKE_QUOTES: false });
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

  it("BRAPI_TOKEN é opcional no worker; vazio conta como ausente (coleta desligada, ticket 09)", () => {
    const base = { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev" };

    expect(parseEnv(workerEnvSchema, base).BRAPI_TOKEN).toBeUndefined();
    expect(parseEnv(workerEnvSchema, { ...base, BRAPI_TOKEN: "" }).BRAPI_TOKEN).toBeUndefined();
    expect(parseEnv(workerEnvSchema, { ...base, BRAPI_TOKEN: "abcdefghij123" }).BRAPI_TOKEN).toBe("abcdefghij123");
  });

  it("BRAPI_TOKEN malformado é recusado sem ecoar o valor", () => {
    expect(() => parseEnv(workerEnvSchema, { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev", BRAPI_TOKEN: "com espaço secreto" })).toThrow(
      /^(?![\s\S]*secreto)[\s\S]*BRAPI_TOKEN/,
    );
  });

  it("MT5 desligado por padrão; ponte só em 127.0.0.1; servidor da corretora em UTC−3 (ADR-0010)", () => {
    const base = { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev" };

    expect(parseEnv(workerEnvSchema, base)).toMatchObject({ MT5_ENABLED: false, MT5_BRIDGE_URL: "http://127.0.0.1:3340", MT5_SERVER_UTC_OFFSET_HOURS: -3 });
    expect(parseEnv(workerEnvSchema, { ...base, MT5_ENABLED: "true", MT5_SERVER_UTC_OFFSET_HOURS: "0" })).toMatchObject({
      MT5_ENABLED: true,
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
