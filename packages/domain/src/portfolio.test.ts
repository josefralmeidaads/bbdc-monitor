import { describe, expect, it } from "vitest";
import { computePortfolio, type CashLedgerEntry, type Transaction } from "./index.js";

// Seed da carteira (DR-02): 40 BBDC3 compradas no fracionário por R$ 508,40.
const initialBuy: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 40, totalAmount: "508.40", tradeDate: "2026-11-06" };

// Esperados: tabela DR-19 (spec 030), conferida com decimal.Decimal HALF_UP — literais, nunca recalculados.
const dr19 = [
  { price: "11.50", marketValue: "460.00", grossPnl: "-48.40", grossPnlPct: "-9.52" },
  { price: "12.00", marketValue: "480.00", grossPnl: "-28.40", grossPnlPct: "-5.59" },
  { price: "12.40", marketValue: "496.00", grossPnl: "-12.40", grossPnlPct: "-2.44" },
  { price: "12.71", marketValue: "508.40", grossPnl: "0.00", grossPnlPct: "0.00" },
  { price: "13.03", marketValue: "521.20", grossPnl: "12.80", grossPnlPct: "2.52" },
  { price: "13.10", marketValue: "524.00", grossPnl: "15.60", grossPnlPct: "3.07" },
  { price: "13.28", marketValue: "531.20", grossPnl: "22.80", grossPnlPct: "4.48" },
  { price: "13.40", marketValue: "536.00", grossPnl: "27.60", grossPnlPct: "5.43" },
  { price: "14.00", marketValue: "560.00", grossPnl: "51.60", grossPnlPct: "10.15" },
  { price: "14.50", marketValue: "580.00", grossPnl: "71.60", grossPnlPct: "14.08" },
  { price: "18.00", marketValue: "720.00", grossPnl: "211.60", grossPnlPct: "41.62" },
  { price: "20.00", marketValue: "800.00", grossPnl: "291.60", grossPnlPct: "57.36" },
] as const;

describe("computePortfolio — posição e P&L bruto (DR-03, DR-19)", () => {
  it.each(dr19)("BBDC3 a R$ $price ⇒ posição $marketValue, P&L $grossPnl ($grossPnlPct%)", (row) => {
    const { holdings } = computePortfolio({ transactions: [initialBuy], cashLedger: [], marks: { BBDC3: row.price } });

    expect(holdings).toHaveLength(1);
    const valuation = holdings[0]?.valuation;
    expect(valuation?.marketValue).toBe(row.marketValue);
    expect(valuation?.grossPnl).toBe(row.grossPnl);
    expect(valuation?.grossPnlPct).toBe(row.grossPnlPct);
  });

  it("captura da XP de 09/11/2026 16:39: BBDC3 a R$ 13,42 ⇒ posição R$ 536,80, P&L R$ 28,40 (5,59%)", () => {
    const [holding] = computePortfolio({ transactions: [initialBuy], cashLedger: [], marks: { BBDC3: "13.42" } }).holdings;

    expect(holding?.valuation).toEqual({ markPrice: "13.42", marketValue: "536.80", grossPnl: "28.40", grossPnlPct: "5.59" });
  });

  it("captura da XP de 09/11/2026 16:51: BBDC3 a R$ 13,43 ⇒ posição R$ 537,20, P&L R$ 28,80 (5,66%)", () => {
    const [holding] = computePortfolio({ transactions: [initialBuy], cashLedger: [], marks: { BBDC3: "13.43" } }).holdings;

    expect(holding?.valuation).toEqual({ markPrice: "13.43", marketValue: "537.20", grossPnl: "28.80", grossPnlPct: "5.66" });
  });

  it("múltiplas posições: cada uma com seu custo; sem preço elegível, só a afetada fica sem valorização", () => {
    const itub: Transaction = { type: "BUY", symbol: "ITUB4", quantity: 10, totalAmount: "350.00", tradeDate: "2026-11-06" };

    const { holdings } = computePortfolio({ transactions: [initialBuy, itub], cashLedger: [], marks: { BBDC3: "13.10" } });

    expect(holdings).toEqual([
      {
        symbol: "BBDC3",
        quantity: 40,
        actualTotalCost: "508.40",
        averageCost: "12.71",
        realizedPnl: "0.00",
        incomeReceived: "0.00",
        valuation: { markPrice: "13.10", marketValue: "524.00", grossPnl: "15.60", grossPnlPct: "3.07" },
      },
      { symbol: "ITUB4", quantity: 10, actualTotalCost: "350.00", averageCost: "35.00", realizedPnl: "0.00", incomeReceived: "0.00", valuation: null },
    ]);
  });

  it("duas compras do mesmo ativo somam quantidade e custo (custo médio ponderado, DR-05)", () => {
    const second: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 20, totalAmount: "268.00", tradeDate: "2026-11-06" };

    const [holding] = computePortfolio({ transactions: [initialBuy, second], cashLedger: [], marks: {} }).holdings;

    expect(holding).toMatchObject({ quantity: 60, actualTotalCost: "776.40", averageCost: "12.94" });
  });

  it("40 BBDC3 por R$ 508,40 ⇒ custo total R$ 508,40 e custo médio R$ 12,71 (nunca o 12,65 da XP)", () => {
    const [holding] = computePortfolio({ transactions: [initialBuy], cashLedger: [], marks: {} }).holdings;

    expect(holding).toMatchObject({ symbol: "BBDC3", quantity: 40, actualTotalCost: "508.40", averageCost: "12.71" });
  });

  it("sem preço elegível ⇒ posição sem valorização (P&L indefinido)", () => {
    const [holding] = computePortfolio({ transactions: [initialBuy], cashLedger: [], marks: {} }).holdings;

    expect(holding?.valuation).toBeNull();
  });

  it("custo zero ⇒ % do P&L indefinido (null), nunca divisão por zero", () => {
    const free: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 10, totalAmount: "0.00", tradeDate: "2026-11-06" };

    const [holding] = computePortfolio({ transactions: [free], cashLedger: [], marks: { BBDC3: "13.00" } }).holdings;

    expect(holding?.valuation).toEqual({ markPrice: "13.00", marketValue: "130.00", grossPnl: "130.00", grossPnlPct: null });
  });
});

describe("computePortfolio — caixa (DR-02)", () => {
  const seedLedger: CashLedgerEntry[] = [
    { type: "BUDGET_SET", amount: "1000.00", occurredAt: new Date("2026-11-06T21:00:00.000Z") },
    { type: "OPENING_BALANCE", amount: "491.60", occurredAt: new Date("2026-11-06T21:00:00.000Z") },
  ];
  const reconciliation: CashLedgerEntry = {
    type: "CASH_RECONCILIATION",
    amount: "-5.04",
    occurredAt: new Date("2026-11-09T16:02:00.000Z"),
  };

  it("seed sem ajuste ⇒ orçamento R$ 1.000,00 e saldo não aplicado R$ 491,60", () => {
    const { cash } = computePortfolio({ transactions: [], cashLedger: seedLedger, marks: {} });

    expect(cash).toEqual({ budget: "1000.00", unappliedBalance: "491.60", reconciledAt: null });
  });

  it("reconciliação de −R$ 5,04 ⇒ saldo R$ 486,56 e data da reconciliação", () => {
    const { cash } = computePortfolio({ transactions: [], cashLedger: [...seedLedger, reconciliation], marks: {} });

    expect(cash).toEqual({ budget: "1000.00", unappliedBalance: "486.56", reconciledAt: new Date("2026-11-09T16:02:00.000Z") });
  });

  it("o caixa não depende da cotação: o P&L não realizado nunca entra no saldo", () => {
    const { cash } = computePortfolio({
      transactions: [initialBuy],
      cashLedger: [...seedLedger, reconciliation],
      marks: { BBDC3: "20.00" },
    });

    expect(cash.unappliedBalance).toBe("486.56");
  });
});

describe("computePortfolio — livro com vários lançamentos (ticket 11)", () => {
  const buy35: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 35, totalAmount: "473.90", tradeDate: "2026-11-11" };

  it("40 + 35 a R$ 13,53 ⇒ 75 ações, custo R$ 982,30, médio R$ 13,10, posição R$ 1.014,75 (XP), P&L R$ 32,45 (3,30%)", () => {
    const [holding] = computePortfolio({ transactions: [initialBuy, buy35], cashLedger: [], marks: { BBDC3: "13.53" } }).holdings;

    expect(holding).toEqual({
      symbol: "BBDC3",
      quantity: 75,
      actualTotalCost: "982.30",
      averageCost: "13.10",
      realizedPnl: "0.00",
      incomeReceived: "0.00",
      valuation: { markPrice: "13.53", marketValue: "1014.75", grossPnl: "32.45", grossPnlPct: "3.30" },
    });
  });

  it("venda de 10 por R$ 142,00 ⇒ P&L realizado R$ 14,90 separado do bruto (RF-07)", () => {
    const sell: Transaction = { type: "SELL", symbol: "BBDC3", quantity: 10, totalAmount: "142.00", tradeDate: "2026-12-01" };
    const [holding] = computePortfolio({ transactions: [initialBuy, sell], cashLedger: [], marks: { BBDC3: "13.10" } }).holdings;

    expect(holding).toMatchObject({ quantity: 30, actualTotalCost: "381.30", averageCost: "12.71", realizedPnl: "14.90" });
    // Bruto só das 30 restantes: 30 × 13,10 − 381,30 = 11,70.
    expect(holding?.valuation).toMatchObject({ marketValue: "393.00", grossPnl: "11.70" });
  });
});

describe("conciliação com a XP de 11/11/2026 10:30 (prints do investidor; a XP aplica o médio antigo às 35 novas)", () => {
  const buy35: Transaction = { type: "BUY", symbol: "BBDC3", quantity: 35, totalAmount: "473.90", tradeDate: "2026-11-11" };

  it("75 a R$ 13,52 ⇒ posição R$ 1.014,00 (= XP); custo R$ 982,30 e médio R$ 13,10 (XP: 953,25 e 12,71); P&L R$ 31,70 (XP: 60,75)", () => {
    const [holding] = computePortfolio({ transactions: [initialBuy, buy35], cashLedger: [], marks: { BBDC3: "13.52" } }).holdings;

    expect(holding).toMatchObject({ quantity: 75, actualTotalCost: "982.30", averageCost: "13.10" });
    expect(holding?.valuation).toEqual({ markPrice: "13.52", marketValue: "1014.00", grossPnl: "31.70", grossPnlPct: "3.23" });
  });
});
