import { describe, expect, it } from "vitest";
import { checkDraftAmounts, planCash, planReversal, planTransaction, type CashLedgerEntry, type LedgerTransaction } from "./index.js";

// Seed da carteira (DR-02): 40 BBDC3 compradas no fracionário por R$ 508,40 (custo médio R$ 12,71).
const initialBuy: LedgerTransaction = { id: "seed", type: "BUY", symbol: "BBDC3", quantity: 40, totalAmount: "508.40", tradeDate: "2026-11-06" };

describe("planTransaction — compra (DR-05: custo médio ponderado)", () => {
  it("compra real de 11/11/2026: +35 BBDC3F a R$ 13,54 (R$ 473,90) ⇒ 75 ações, custo R$ 982,30, médio R$ 13,10, caixa −R$ 473,90", () => {
    const plan = planTransaction([initialBuy], { type: "BUY", symbol: "BBDC3", quantity: 35, totalAmount: "473.90", tradeDate: "2026-11-11" });

    // Esperados independentes: XP mostra 75 ações e "Disponível para negociar" R$ 12,66 (= 486,56 − 473,90).
    expect(plan).toEqual({
      ok: true,
      before: { symbol: "BBDC3", quantity: 40, actualTotalCost: "508.40", averageCost: "12.71", realizedPnl: "0.00", incomeReceived: "0.00" },
      after: { symbol: "BBDC3", quantity: 75, actualTotalCost: "982.30", averageCost: "13.10", realizedPnl: "0.00", incomeReceived: "0.00" },
      realizedPnl: null,
      cashEffect: "-473.90",
    });
  });
});

describe("planTransaction — venda (DR-05: custo sai pelo médio; P&L realizado separado)", () => {
  it("spec 050/RF-07: venda de 10 com líquido R$ 142,00 ⇒ 30 ações, custo R$ 381,30, médio R$ 12,71, realizado R$ 14,90, caixa +R$ 142,00", () => {
    const plan = planTransaction([initialBuy], { type: "SELL", symbol: "BBDC3", quantity: 10, totalAmount: "142.00", tradeDate: "2026-12-01" });

    expect(plan).toEqual({
      ok: true,
      before: { symbol: "BBDC3", quantity: 40, actualTotalCost: "508.40", averageCost: "12.71", realizedPnl: "0.00", incomeReceived: "0.00" },
      after: { symbol: "BBDC3", quantity: 30, actualTotalCost: "381.30", averageCost: "12.71", realizedPnl: "14.90", incomeReceived: "0.00" },
      realizedPnl: "14.90",
      cashEffect: "142.00",
    });
  });

  it("venda maior que a posição ⇒ recusada, nada calculado (API responde 422)", () => {
    const plan = planTransaction([initialBuy], { type: "SELL", symbol: "BBDC3", quantity: 41, totalAmount: "580.00", tradeDate: "2026-12-01" });

    expect(plan).toEqual({ ok: false, error: { code: "INSUFFICIENT_QUANTITY", available: 40, requested: 41, tradeDate: "2026-12-01" } });
  });
});

describe("planTransaction — proventos (DR-05/DR-17: fora do custo e do P&L bruto)", () => {
  it.each(["DIVIDEND", "JCP"] as const)("%s líquido de R$ 3,40 sobre 40 ações ⇒ custo e médio intactos, recebido R$ 3,40, caixa +R$ 3,40", (type) => {
    const plan = planTransaction([initialBuy], { type, symbol: "BBDC3", quantity: 40, totalAmount: "3.40", tradeDate: "2026-12-15" });

    expect(plan).toEqual({
      ok: true,
      before: { symbol: "BBDC3", quantity: 40, actualTotalCost: "508.40", averageCost: "12.71", realizedPnl: "0.00", incomeReceived: "0.00" },
      after: { symbol: "BBDC3", quantity: 40, actualTotalCost: "508.40", averageCost: "12.71", realizedPnl: "0.00", incomeReceived: "3.40" },
      realizedPnl: null,
      cashEffect: "3.40",
    });
  });
});

describe("planTransaction — eventos corporativos (DR-17: quantidade muda, custo total preservado, sem caixa)", () => {
  it.each([
    { type: "SPLIT", quantity: 40, after: 80, averageCost: "6.36" }, // desdobramento 1:2 (508,40 ÷ 80 = 6,355 ⇒ 6,36 HALF_UP)
    { type: "REVERSE_SPLIT", quantity: 30, after: 10, averageCost: "50.84" }, // grupamento 4:1 (508,40 ÷ 10)
    { type: "BONUS", quantity: 4, after: 44, averageCost: "11.55" }, // bonificação de 10% (508,40 ÷ 44 = 11,5545…)
  ] as const)("$type de $quantity ações ⇒ $after ações, custo R$ 508,40, médio R$ $averageCost", ({ type, quantity, after, averageCost }) => {
    const plan = planTransaction([initialBuy], { type, symbol: "BBDC3", quantity, totalAmount: "0.00", tradeDate: "2026-12-20" });

    expect(plan).toMatchObject({
      ok: true,
      after: { quantity: after, actualTotalCost: "508.40", averageCost, realizedPnl: "0.00", incomeReceived: "0.00" },
      realizedPnl: null,
      cashEffect: "0.00",
    });
  });

  it("grupamento maior que a posição ⇒ recusado", () => {
    const plan = planTransaction([initialBuy], { type: "REVERSE_SPLIT", symbol: "BBDC3", quantity: 40, totalAmount: "0.00", tradeDate: "2026-12-20" });

    expect(plan).toEqual({ ok: false, error: { code: "INSUFFICIENT_QUANTITY", available: 40, requested: 40, tradeDate: "2026-12-20" } });
  });
});

describe("planReversal — estorno (DR-06: o original sai do livro efetivo, nada é apagado)", () => {
  const buy35: LedgerTransaction = { id: "buy-35", type: "BUY", symbol: "BBDC3", quantity: 35, totalAmount: "473.90", tradeDate: "2026-11-11" };

  it("estornar a compra de 35 ⇒ volta a 40 ações, R$ 508,40, médio R$ 12,71; caixa +R$ 473,90", () => {
    const plan = planReversal([initialBuy, buy35], "buy-35", "-473.90");

    expect(plan).toEqual({
      ok: true,
      before: { symbol: "BBDC3", quantity: 75, actualTotalCost: "982.30", averageCost: "13.10", realizedPnl: "0.00", incomeReceived: "0.00" },
      after: { symbol: "BBDC3", quantity: 40, actualTotalCost: "508.40", averageCost: "12.71", realizedPnl: "0.00", incomeReceived: "0.00" },
      realizedPnl: null,
      cashEffect: "473.90",
    });
  });

  it("estorno que deixaria uma venda posterior sem ações ⇒ recusado", () => {
    const sell50: LedgerTransaction = { id: "sell-50", type: "SELL", symbol: "BBDC3", quantity: 50, totalAmount: "700.00", tradeDate: "2026-12-01" };

    expect(planReversal([initialBuy, buy35, sell50], "buy-35", "-473.90")).toEqual({
      ok: false,
      error: { code: "INSUFFICIENT_QUANTITY", available: 40, requested: 50, tradeDate: "2026-12-01" },
    });
  });

  it("lançamento que não está no livro efetivo (inexistente ou já estornado) ⇒ NOT_FOUND", () => {
    expect(planReversal([initialBuy], "buy-35", "-473.90")).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("lançamento inicial (sem movimento de caixa gravado: o saldo de abertura já veio líquido) ⇒ recusado; o caixa nunca fica inconsistente", () => {
    expect(planReversal([initialBuy, buy35], "seed", null)).toEqual({ ok: false, error: { code: "NO_CASH_MOVEMENT" } });
  });

  it("evento corporativo não mexe no caixa: estorno de desdobramento sem movimento gravado ⇒ ok, caixa 0,00", () => {
    const split: LedgerTransaction = { id: "split", type: "SPLIT", symbol: "BBDC3", quantity: 40, totalAmount: "0.00", tradeDate: "2026-12-20" };

    expect(planReversal([initialBuy, split], "split", null)).toMatchObject({ ok: true, after: { quantity: 40, averageCost: "12.71" }, cashEffect: "0.00" });
  });
});

describe("checkDraftAmounts — o total informado fecha com quantidade, preço e taxas", () => {
  const today = "2026-11-11";

  it("compra real: 35 × R$ 13,54 + taxas R$ 0,00 = R$ 473,90 ⇒ ok", () => {
    expect(checkDraftAmounts({ type: "BUY", quantity: 35, unitPrice: "13.54", fees: "0.00", totalAmount: "473.90", tradeDate: "2026-11-11" }, today)).toEqual({ ok: true });
  });

  it("RF-07: venda de 10 a R$ 14,20 sem taxas = líquido R$ 142,00 ⇒ ok", () => {
    expect(checkDraftAmounts({ type: "SELL", quantity: 10, unitPrice: "14.20", fees: "0.00", totalAmount: "142.00", tradeDate: "2026-11-11" }, today)).toEqual({ ok: true });
  });

  it("compra com taxa que não fecha: 35 × 13,54 + 0,14 ≠ 473,90 ⇒ diz o total esperado (R$ 474,04)", () => {
    expect(checkDraftAmounts({ type: "BUY", quantity: 35, unitPrice: "13.54", fees: "0.14", totalAmount: "473.90", tradeDate: today }, today)).toEqual({
      ok: false,
      code: "TOTAL_MISMATCH",
      expectedTotal: "474.04",
    });
  });

  it("venda desconta as taxas: 10 × 14,20 − 0,05 = R$ 141,95", () => {
    expect(checkDraftAmounts({ type: "SELL", quantity: 10, unitPrice: "14.20", fees: "0.05", totalAmount: "142.00", tradeDate: today }, today)).toEqual({
      ok: false,
      code: "TOTAL_MISMATCH",
      expectedTotal: "141.95",
    });
  });

  it.each(["BUY", "SELL", "DIVIDEND", "JCP"] as const)("%s com valor zero ⇒ recusado", (type) => {
    expect(checkDraftAmounts({ type, quantity: 10, totalAmount: "0.00", tradeDate: today }, today)).toEqual({ ok: false, code: "AMOUNT_REQUIRED" });
  });

  it.each(["SPLIT", "REVERSE_SPLIT", "BONUS"] as const)("%s com valor, preço ou taxa ⇒ recusado (evento não mexe no caixa)", (type) => {
    expect(checkDraftAmounts({ type, quantity: 10, totalAmount: "5.00", tradeDate: today }, today)).toEqual({ ok: false, code: "EVENT_WITH_AMOUNT" });
    expect(checkDraftAmounts({ type, quantity: 10, unitPrice: "1.00", totalAmount: "0.00", tradeDate: today }, today)).toEqual({ ok: false, code: "EVENT_WITH_AMOUNT" });
  });

  it("pregão no futuro ⇒ recusado (nunca lançar o que ainda não aconteceu)", () => {
    expect(checkDraftAmounts({ type: "BUY", quantity: 1, totalAmount: "13.54", tradeDate: "2026-11-12" }, today)).toEqual({ ok: false, code: "FUTURE_TRADE_DATE" });
  });
});

describe("planCash — saldo não aplicado antes e depois (DR-02)", () => {
  // Caixa do seed: orçamento R$ 1.000,00 (não soma), abertura R$ 491,60 e reconciliação −R$ 5,04 ⇒ R$ 486,56.
  const seedCash: CashLedgerEntry[] = [
    { type: "BUDGET_SET", amount: "1000.00", occurredAt: new Date("2026-11-06T03:00:00Z") },
    { type: "OPENING_BALANCE", amount: "491.60", occurredAt: new Date("2026-11-06T03:00:00Z") },
    { type: "CASH_RECONCILIATION", amount: "-5.04", occurredAt: new Date("2026-11-09T16:02:00Z") },
  ];

  it("compra real −R$ 473,90 ⇒ R$ 486,56 → R$ 12,66 (o “Disponível para negociar” da XP)", () => {
    expect(planCash(seedCash, "-473.90")).toEqual({ cashBefore: "486.56", cashAfter: "12.66" });
  });
});
