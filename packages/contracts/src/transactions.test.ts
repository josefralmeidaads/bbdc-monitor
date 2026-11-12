import { describe, expect, it } from "vitest";
import { auditLogDtoSchema } from "./transactions.js";

// Registro real de 11/11/2026 (compra de 35 BBDC3F a 13,54), copiado do `audit_logs` por leitura: o contrato tem de aceitá-lo.
const created = {
  id: "2b0f6f0e-6a3e-4c1e-9d55-8d1c1f0a7b21",
  occurredAt: "2026-11-11T14:24:49.000Z",
  actor: "investidor (sessão 1a2b3c4d)",
  action: "TRANSACTION_CREATED",
  entityType: "transaction",
  entityId: "9c2b1e47-3f7d-4b8a-a1c2-5e6f7a8b9c0d",
  reason: null,
  before: { cash: "486.56", holding: { symbol: "BBDC3", quantity: 40, averageCost: "12.71", realizedPnl: "0.00", incomeReceived: "0.00", actualTotalCost: "508.40" } },
  after: {
    cash: "12.66",
    holding: { symbol: "BBDC3", quantity: 75, averageCost: "13.10", realizedPnl: "0.00", incomeReceived: "0.00", actualTotalCost: "982.30" },
    cashEffect: "-473.90",
    realizedPnl: null,
  },
  correlationId: null,
} as const;

describe("auditLogDtoSchema — antes/depois com contrato (revisão de 12/11/2026)", () => {
  it("aceita o registro real de 11/11 e o de estorno (com transactionId)", () => {
    expect(auditLogDtoSchema.parse(created).after?.holding.averageCost).toBe("13.10");
    const reversal = {
      ...created,
      action: "TRANSACTION_REVERSED",
      entityType: "transaction_reversal",
      before: { transactionId: created.entityId, ...created.after, cashEffect: undefined, realizedPnl: undefined },
      after: { transactionId: created.entityId, ...created.before, cashEffect: "473.90" },
    };
    expect(auditLogDtoSchema.parse(reversal).before?.cash).toBe("12.66");
  });

  it("recusa dinheiro como número (float) e caixa ausente — nunca chega à tela sem validação", () => {
    expect(auditLogDtoSchema.safeParse({ ...created, after: { ...created.after, cash: 12.66 } }).success).toBe(false);
    expect(auditLogDtoSchema.safeParse({ ...created, before: { holding: created.before.holding } }).success).toBe(false);
    expect(auditLogDtoSchema.safeParse({ ...created, before: { ...created.before, holding: { quantity: "40" } } }).success).toBe(false);
  });
});
