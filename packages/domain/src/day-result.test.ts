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

  it("DR-07 v2: compra no próprio pregão entra pelo preço pago (40 × 0,05 + 10 × (13,47 − 13,42) = R$ 2,50)", () => {
    const today: Transaction = { ...buy, quantity: 10, totalAmount: "134.20", tradeDate: "2026-11-10" };
    // Base = 40 × 13,42 + 134,20 = 671,00 ⇒ 2,50 ÷ 671,00 = 0,37%; referência = 671,00 ÷ 50 = 13,42.
    expect(at("13.47", "13.42", [buy, today])).toEqual({ quantity: 50, reference: "13.42", dayResult: "2.50", dayPct: "0.37" });
    // Primeira compra no próprio dia: 10 × (13,47 − 13,42) = 0,50 sobre 134,20.
    expect(at("13.47", "13.42", [today])).toEqual({ quantity: 10, reference: "13.42", dayResult: "0.50", dayPct: "0.37" });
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

describe("computeDayResult — quantidade na abertura pelo livro (ticket 11)", () => {
  it("venda de 10 num pregão anterior ⇒ abre com 30, não 50: 13,28 contra 13,03 ⇒ R$ 7,50 (+1,92%)", () => {
    const sell: Transaction = { type: "SELL", symbol: "BBDC3", quantity: 10, totalAmount: "130.00", tradeDate: "2026-11-07" };

    expect(at("13.28", "13.03", [buy, sell])).toEqual({ quantity: 30, reference: "13.03", dayResult: "7.50", dayPct: "1.92" });
  });

  it("compra real de 11/11 (+35 a 13,54) a 13,53: badge da XP “75 C R$ 8,45”, linha 13,42 (Home Broker 10:15)", () => {
    const buy35: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 35, totalAmount: "473.90", tradeDate: "2026-11-11" };
    const day = computeDayResult({ transactions: [buy, buy35], symbol: "BBDC3", sessionDate: "2026-11-11", price: "13.53", previousClose: "13.31" });

    // 40 × 0,22 + 35 × (13,53 − 13,54) = 8,80 − 0,35 = 8,45; base 532,40 + 473,90 = 1.006,30 (0,84%); referência 1.006,30 ÷ 75 = 13,4173.
    expect(day).toEqual({ quantity: 75, reference: "13.42", dayResult: "8.45", dayPct: "0.84" });
  });

  it("compra real de 11/11 a 13,42: badges dos prints — XP “75 C R$ 0,20” (o antigo JFA mostrava “40 C R$ 4,40”)", () => {
    const buy35: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 35, totalAmount: "473.90", tradeDate: "2026-11-11" };
    const day = computeDayResult({ transactions: [buy, buy35], symbol: "BBDC3", sessionDate: "2026-11-11", price: "13.42", previousClose: "13.31" });

    // 40 × 0,11 + 35 × (−0,12) = 4,40 − 4,20 = 0,20 (= 75 × 13,42 − 532,40 − 473,90); 0,20 ÷ 1.006,30 = 0,02%.
    expect(day).toEqual({ quantity: 75, reference: "13.42", dayResult: "0.20", dayPct: "0.02" });
  });

  it("venda parcial no próprio pregão: 10 vendidas por R$ 133,00 (13,30) ⇒ +2,70 nelas + 30 × 0,25 = R$ 10,20", () => {
    const sellToday: Transaction = { type: "SELL", symbol: "BBDC3", quantity: 10, totalAmount: "133.00", tradeDate: session };

    // Base = só o que estava na abertura (521,20): 10,20 ÷ 521,20 = 1,96%; referência = (521,20 − 133,00) ÷ 30 = 12,94.
    expect(at("13.28", "13.03", [buy, sellToday])).toEqual({ quantity: 30, reference: "12.94", dayResult: "10.20", dayPct: "1.96" });
  });

  it("venda total no próprio pregão ⇒ sem posição, sem linha (null)", () => {
    const sellAll: Transaction = { type: "SELL", symbol: "BBDC3", quantity: 40, totalAmount: "532.00", tradeDate: session };

    expect(at("13.28", "13.03", [buy, sellAll])).toBeNull();
  });

  it("desdobramento 1:2 no próprio pregão: 80 × 6,71 − 40 × 13,31 = R$ 4,40 (igual a 40 × 0,11 sem o evento)", () => {
    const split: Transaction = { type: "SPLIT", symbol: "BBDC3", quantity: 40, totalAmount: "0.00", tradeDate: session };

    // Base 532,40 ⇒ 0,83%; referência 532,40 ÷ 80 = 6,655 ⇒ 6,66 (HALF_UP).
    expect(at("6.71", "13.31", [buy, split])).toEqual({ quantity: 80, reference: "6.66", dayResult: "4.40", dayPct: "0.83" });
  });

  it("provento no próprio pregão não é resultado do dia (DR-17: fora do P&L)", () => {
    const jcp: Transaction = { type: "JCP", symbol: "BBDC3", quantity: 40, totalAmount: "3.40", tradeDate: session };

    expect(at("13.28", "13.03", [buy, jcp])).toEqual({ quantity: 40, reference: "13.03", dayResult: "10.00", dayPct: "1.92" });
  });

  it("lançamento de pregão posterior ao da cotação não entra (cotação velha = resultado daquele pregão)", () => {
    const tomorrow: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 35, totalAmount: "473.90", tradeDate: "2026-11-11" };

    expect(at("13.28", "13.03", [buy, tomorrow])).toEqual({ quantity: 40, reference: "13.03", dayResult: "10.00", dayPct: "1.92" });
  });
});

describe("conciliação com a XP de 11/11/2026 10:30 — resultado do dia (DR-07)", () => {
  it("13,52 contra 13,31 ⇒ 40 × 0,21 + 35 × (−0,02) = R$ 7,70 (0,77%); a Carteira da XP mostra 75 × 0,21 = R$ 15,75 (outra regra)", () => {
    const buy35: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 35, totalAmount: "473.90", tradeDate: "2026-11-11" };
    const day = computeDayResult({ transactions: [buy, buy35], symbol: "BBDC3", sessionDate: "2026-11-11", price: "13.52", previousClose: "13.31" });

    expect(day).toEqual({ quantity: 75, reference: "13.42", dayResult: "7.70", dayPct: "0.77" });
  });
});

describe("computeDayResult — livro corrompido nunca vira “sem resultado” em silêncio", () => {
  it("venda de 50 com só 40 na carteira ⇒ erro (igual à Posição)", () => {
    const sell50: Transaction = { type: "SELL", symbol: "BBDC3", quantity: 50, totalAmount: "650.00", tradeDate: "2026-11-07" };

    expect(() => at("13.28", "13.03", [buy, sell50])).toThrow(/não fecha/);
  });
});
