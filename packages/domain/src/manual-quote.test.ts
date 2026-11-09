import { describe, expect, it } from "vitest";
import { parseManualQuote } from "./index.js";

// Cotação digitada pelo investidor (ADR-0005: entrada manual; spec 040: horário informado é obrigatório).
// Horários em São Paulo (UTC−3, sem horário de verão desde 2019). "Agora" = 09/11/2026 16:40 em SP.
const NOW = new Date("2026-11-09T19:40:00.000Z");

describe("parseManualQuote — cotação manual (ADR-0005, ADR-0006)", () => {
  it("13,42 observado em 09/11/2026 16:39 ⇒ BBDC3 lote padrão, fonte MANUAL, horário 19:39Z", () => {
    const result = parseManualQuote({ price: "13,42", observedAt: "09/11/2026 16:39" }, NOW);

    expect(result).toEqual({
      ok: true,
      quote: {
        symbol: "BBDC3",
        market: "LOTE_PADRAO",
        price: "13.42",
        previousClose: null,
        priceType: "LAST_TRADE",
        marketTimestamp: new Date("2026-11-09T19:39:00.000Z"),
        timestampSemantics: "UNKNOWN",
        receivedAt: NOW,
        source: { name: "MANUAL", plan: null, declaredDelaySeconds: null, termsUrl: null },
      },
    });
  });

  it("aceita ponto decimal (13.42) igual a vírgula", () => {
    const result = parseManualQuote({ price: "13.42", observedAt: "09/11/2026 16:39" }, NOW);

    expect(result.ok && result.quote.price).toBe("13.42");
  });

  it.each(["0", "0,00", "-13,42", "abc", "13,4", "13,425", ""])("preço inválido %j ⇒ recusa (nenhum valor inventado)", (price) => {
    expect(parseManualQuote({ price, observedAt: "09/11/2026 16:39" }, NOW)).toEqual({ ok: false, error: "INVALID_PRICE" });
  });

  it.each(["2026-11-09 16:39", "31/02/2026 10:00", "09/11/2026 24:00", "09/11/2026", ""])(
    "horário inválido %j ⇒ recusa (horário é obrigatório)",
    (observedAt) => {
      expect(parseManualQuote({ price: "13,42", observedAt }, NOW)).toEqual({ ok: false, error: "INVALID_TIMESTAMP" });
    },
  );

  it("horário mais de 60 s no futuro ⇒ recusa (ADR-0006 §7)", () => {
    expect(parseManualQuote({ price: "13,42", observedAt: "09/11/2026 16:42" }, NOW)).toEqual({ ok: false, error: "FUTURE_TIMESTAMP" });
  });

  it("até 60 s à frente do relógio é tolerado", () => {
    expect(parseManualQuote({ price: "13,42", observedAt: "09/11/2026 16:41" }, NOW).ok).toBe(true);
  });
});
