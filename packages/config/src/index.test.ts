import { describe, expect, it } from "vitest";
import { apiEnvSchema, InvalidEnvError, parseEnv, testDatabaseEnvSchema } from "./index.js";

describe("parseEnv", () => {
  it("converte e tipa as variáveis da API, aplicando os padrões", () => {
    const env = parseEnv(apiEnvSchema, { DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev", API_PORT: "4000" });

    expect(env).toEqual({ DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev", API_HOST: "127.0.0.1", API_PORT: 4000 });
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

  it("recusa banco de testes que não seja o bbdc_test", () => {
    expect(() => parseEnv(testDatabaseEnvSchema, { TEST_DATABASE_URL: "postgres://u:p@127.0.0.1:5434/bbdc_dev" })).toThrow(
      /TEST_DATABASE_URL: precisa apontar para o banco descartável bbdc_test/,
    );
  });
});
