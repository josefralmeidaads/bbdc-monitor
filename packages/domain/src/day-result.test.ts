import { describe, expect, it } from "vitest";
import { computeDayResult, type Transaction } from "./index.js";

// Compra do seed: 06/11/2026, 40 BBDC3 por R$ 508,40.
const buy: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 40, totalAmount: "508.40", tradeDate: "2026-11-06" };
const session = "2026-11-10"; // pregão de 10/11/2026

const at = (price: string, previousClose: string | null, transactions: Transaction[] = [buy]) =>
  computeDayResult({ transactions, symbol: "BBDC3", sessionDate: session, price, previousClose });

// DR-07: dayResult = qtyAtSessionOpen × (price − previousClose); dayPct sobre qtyAtSessionOpen × previousClose. Esperados literais.
describe("computeDayResult — resultado do dia (DR-07)", () => {
  it("exemplo do DR-07: 13,28 contra 13,03 ⇒ R$ 10,00 (+1,92%)", () => {
    expect(at("13.28", "13.03")).toEqual({ quantity: 40, reference: "13.03", dayResult: "10.00", dayPct: "1.92" });
  });

  it("captura da XP de 09/11/2026 16:51: 13,43 contra 13,03 ⇒ R$ 16,00 (+3,07%)", () => {
    expect(at("13.43", "13.03")).toMatchObject({ dayResult: "16.00", dayPct: "3.07" });
  });

  it("linha da posição no Home Broker de 10/11/2026 11:27: 40 C a 13,47 contra 13,42 ⇒ R$ 2,00", () => {
    expect(at("13.47", "13.42")).toEqual({ quantity: 40, reference: "13.42", dayResult: "2.00", dayPct: "0.37" });
  });

  it("dia de queda: 13,30 contra 13,42 ⇒ −R$ 4,80 (−0,89%)", () => {
    expect(at("13.30", "13.42")).toMatchObject({ dayResult: "-4.80", dayPct: "-0.89" });
  });

  it("compra feita no próprio pregão não entra (só a quantidade da abertura)", () => {
    const today: Transaction = { ...buy, quantity: 10, totalAmount: "134.20", tradeDate: "2026-11-10" };
    expect(at("13.47", "13.42", [buy, today])).toMatchObject({ quantity: 40, dayResult: "2.00" });
    expect(at("13.47", "13.42", [today])).toBeNull();
  });

  it("sem fechamento anterior ou sem posição ⇒ null (nunca inventa base)", () => {
    expect(at("13.47", null)).toBeNull();
    expect(at("13.47", "13.42", [])).toBeNull();
  });

  it("só conta o ativo pedido", () => {
    const itub: Transaction = { type: "BUY", symbol: "ITUB4", quantity: 10, totalAmount: "350.00", tradeDate: buy.tradeDate };
    expect(at("13.47", "13.42", [itub])).toBeNull();
  });
});
