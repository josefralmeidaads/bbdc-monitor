import type { DataSource } from "typeorm";
import { CashLedgerSchema, TransactionSchema, type CashLedgerRow, type TransactionRow } from "./schemas/portfolio.schema.js";

/**
 * Fonte de verdade da carteira (DR-02, CLAUDE.md). Valores informados pelo investidor:
 * compra de 40 BBDC3 no fracionário (BBDC3F) em 06/11/2026 por R$ 508,40 (custo médio R$ 12,71 —
 * o R$ 12,65 da XP nunca é usado), orçamento R$ 1.000,00, saldo inicial R$ 491,60 e a reconciliação
 * aprovada em 09/11/2026 (−R$ 5,04 ⇒ R$ 486,56).
 */
const INITIAL_BUY: Omit<TransactionRow, "id" | "createdAt"> = {
  type: "BUY",
  symbol: "BBDC3",
  market: "FRACIONARIO",
  executionSymbol: "BBDC3F",
  quantity: 40,
  totalAmount: "508.40",
  tradeDate: "2026-11-06",
  note: "Compra inicial no fracionário (BBDC3F); custo total efetivo informado pelo investidor.",
  idempotencyKey: "seed:2026-11-06:buy-40-bbdc3",
  unitPrice: null,
  fees: null,
  executedAt: null,
  requestFingerprint: null,
};

const CASH_ENTRIES: Array<Omit<CashLedgerRow, "id" | "createdAt" | "transactionId" | "reversalId">> = [
  {
    entryType: "BUDGET_SET",
    amount: "1000.00",
    reason: "Orçamento de referência do plano.",
    occurredAt: new Date("2026-11-06T03:00:00.000Z"), // 06/11/2026 00h00 (São Paulo)
    idempotencyKey: "seed:2026-11-06:budget",
  },
  {
    entryType: "OPENING_BALANCE",
    amount: "491.60",
    reason: "Saldo não aplicado de referência após a compra inicial.",
    occurredAt: new Date("2026-11-06T03:00:00.000Z"),
    idempotencyKey: "seed:2026-11-06:opening-balance",
  },
  {
    entryType: "CASH_RECONCILIATION",
    amount: "-5.04",
    reason: "Diferença observada na XP em 09/11/2026 — a identificar.",
    occurredAt: new Date("2026-11-09T16:02:00.000Z"), // 09/11/2026 13h02 (São Paulo), captura da XP
    idempotencyKey: "seed:2026-11-09:cash-reconciliation",
  },
];

export interface SeedResult {
  inserted: number;
  alreadyPresent: number;
}

/** Idempotente: cada lançamento tem `idempotency_key`; rodar de novo não duplica nem altera nada. */
export async function seedInitialPortfolio(dataSource: DataSource): Promise<SeedResult> {
  return dataSource.transaction(async (manager) => {
    const tx = await manager.createQueryBuilder().insert().into(TransactionSchema).values(INITIAL_BUY).orIgnore().returning(["id"]).execute();
    const cash = await manager.createQueryBuilder().insert().into(CashLedgerSchema).values(CASH_ENTRIES).orIgnore().returning(["id"]).execute();
    const inserted = (tx.raw as unknown[]).length + (cash.raw as unknown[]).length;
    return { inserted, alreadyPresent: 1 + CASH_ENTRIES.length - inserted };
  });
}
