import { describe, expect, it } from "vitest";
import { barsQuerySchema, barsResponseSchema } from "./bars.js";

// Ticket 35: o fracionário é uma série própria do contrato; a linha da posição é a do ativo, pelo lote padrão (ADR market-data-provenance §4).
describe("contrato de GET /api/v1/bars", () => {
  it("aceita symbol=BBDC3F e recusa ativo fora do plano", () => {
    expect(barsQuerySchema.parse({ symbol: "BBDC3F", timeframe: "1m", range: "5D" }).symbol).toBe("BBDC3F");
    expect(barsQuerySchema.parse({}).symbol).toBe("BBDC3");
    expect(barsQuerySchema.safeParse({ symbol: "PETR4" }).success).toBe(false);
  });

  it("resposta do fracionário: mercado FRACIONARIO e a linha da posição do ativo (calculada pelo lote padrão)", () => {
    const body = barsResponseSchema.parse({
      symbol: "BBDC3F",
      market: "FRACIONARIO",
      timeframe: "1m",
      range: "5D",
      source: { name: "MT5", plan: "CORRETORA", declaredDelaySeconds: null, termsUrl: null },
      bars: [{ start: "2026-11-10T13:00:00.000Z", open: "13.50", high: "13.56", low: "13.50", close: "13.56", volume: "310" }],
      lastBarAt: "2026-11-10T13:00:00.000Z",
      // Fechamento anterior = o do lote padrão (13,42; ticket 40): (13,56 − 13,42) ÷ 13,42 = +1,04%.
      quote: {
        last: "13.56",
        previousClose: "13.42",
        changePct: "1.04",
        lastTrade: null,
        session: { date: "2026-11-10", previousClose: "13.42", deals: null, open: "13.50", high: "13.56", low: "13.50", close: "13.56", volume: "310", turnoverEstimate: "4203.60" },
      },
      position: { quantity: 40, reference: "13.42", dayResult: "5.20", dayPct: "0.97", sessionDate: "2026-11-10" },
      servedAt: "2026-11-10T13:01:00.000Z",
    });

    expect(body).toMatchObject({ symbol: "BBDC3F", market: "FRACIONARIO", position: { quantity: 40, dayResult: "5.20" } });
  });

  it("preço da barra só como string decimal de 2 casas (nunca number)", () => {
    const bar = { start: "2026-11-10T13:00:00.000Z", open: 13.5, high: "13.56", low: "13.50", close: "13.56", volume: "310" };
    expect(barsResponseSchema.shape.bars.element.safeParse(bar).success).toBe(false);
  });
});
