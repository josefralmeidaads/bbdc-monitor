import { z } from "zod";
import { describe, expect, it } from "vitest";
import "./strict-csp.js";
import { barsResponseSchema } from "./index.js";

// Auditoria CSP estrita do celular (11/11/2026): o Zod testa `Function("")` ao criar schemas; o erro é capturado,
// mas a CSP estrita reporta `securitypolicyviolation` (script-src eval). Modo `jitless` = sem esse teste.
describe("@bbdc/contracts/strict-csp — validação sem eval no navegador", () => {
  it("importado antes dos schemas, liga o modo jitless e o parse continua validando igual", () => {
    expect(z.config().jitless).toBe(true);
    expect(barsResponseSchema.safeParse({ symbol: "BBDC3" }).success).toBe(false);
  });
});
