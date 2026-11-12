import { z } from "zod";

// Ticket 11 (spec 050, DR-05/06/17): lançamentos manuais, estorno e trilha de auditoria. Dinheiro sempre string decimal.

const money = z.string().regex(/^-?\d+\.\d{2}$/, "valor em reais: string decimal com 2 casas");
const nonNegativeMoney = z.string().regex(/^\d+\.\d{2}$/, "valor em reais, sem sinal, com 2 casas (ex.: 473.90)");
/** Preço por ação com 2 casas (passo de preço da B3: R$ 0,01), maior que zero — conferido só por texto, nunca `Number`. */
const unitPrice = z.string().regex(/^(?!0+\.00$)\d+\.\d{2}$/, "preço por ação maior que zero, com 2 casas (ex.: 13.54)");

/** GLOSSARY: Lançamento. Proventos (DIVIDEND, JCP) e eventos corporativos (SPLIT, REVERSE_SPLIT, BONUS) seguem o DR-17. */
export const transactionTypeSchema = z.enum(["BUY", "SELL", "DIVIDEND", "JCP", "SPLIT", "REVERSE_SPLIT", "BONUS"]);
export type TransactionType = z.infer<typeof transactionTypeSchema>;

/** Mercado da execução: o fracionário executa como BBDC3F, mas a posição é sempre BBDC3 (DR-02). */
export const transactionMarketSchema = z.enum(["LOTE_PADRAO", "FRACIONARIO"]);
export type TransactionMarket = z.infer<typeof transactionMarketSchema>;

/** Ticker da execução: fracionário = `BBDC3F`; lote padrão = `BBDC3` (o símbolo da posição é sempre `PLAN_SYMBOL`). */
export const executionSymbolOf = (market: TransactionMarket): string => (market === "FRACIONARIO" ? "BBDC3F" : "BBDC3");

/** Corpo de `POST /transactions` e de `POST /transactions/preview`. O símbolo é sempre o do plano (BBDC3). */
export const createTransactionSchema = z
  .object({
    type: transactionTypeSchema,
    market: transactionMarketSchema,
    quantity: z.number().int().positive().max(1_000_000),
    /** Compra/venda: preço por ação; se vier, `total` tem de fechar com `quantidade × preço ± taxas`. */
    unitPrice: unitPrice.nullable().optional(),
    fees: nonNegativeMoney.nullable().optional(),
    /** Compra: custo total efetivo; venda e proventos: valor líquido; eventos: `"0.00"`. */
    totalAmount: nonNegativeMoney,
    /** Pregão da operação (`AAAA-MM-DD`, São Paulo). */
    tradeDate: z.iso.date(),
    /** Horário da execução informado pela corretora (opcional), com fuso. */
    executedAt: z.iso.datetime({ offset: true }).nullable().optional(),
    note: z.string().trim().max(500).nullable().optional(),
  })
  .strict();
export type CreateTransactionInput = z.infer<typeof createTransactionSchema>;

/** Corpo de `POST /transactions/{id}/reversal`: motivo obrigatório (DR-06). */
export const reverseTransactionSchema = z.object({ reason: z.string().trim().min(3, "informe o motivo do estorno").max(500) }).strict();
export type ReverseTransactionInput = z.infer<typeof reverseTransactionSchema>;

/** Cabeçalho obrigatório das mutações do livro (spec 050). */
export const idempotencyKeySchema = z.string().regex(/^[\w.:-]{8,128}$/, "Idempotency-Key com 8 a 128 caracteres (letras, números, . : - _)");

export const holdingSnapshotSchema = z.object({
  symbol: z.string(),
  quantity: z.number().int().nonnegative(),
  actualTotalCost: money,
  averageCost: money.nullable(),
  realizedPnl: money,
  incomeReceived: money,
});
export type HoldingSnapshotDto = z.infer<typeof holdingSnapshotSchema>;

export const transactionDtoSchema = z.object({
  id: z.uuid(),
  type: transactionTypeSchema,
  symbol: z.string(),
  market: transactionMarketSchema,
  executionSymbol: z.string(),
  quantity: z.number().int().positive(),
  unitPrice: money.nullable(),
  fees: money.nullable(),
  totalAmount: money,
  tradeDate: z.iso.date().nullable(),
  executedAt: z.iso.datetime().nullable(),
  note: z.string().nullable(),
  createdAt: z.iso.datetime(),
  /** Efeito no saldo não aplicado (negativo = saiu). O lançamento inicial não tem: o saldo de abertura já é posterior a ele. */
  cashEffect: money.nullable(),
  reversal: z.object({ id: z.uuid(), reason: z.string(), createdAt: z.iso.datetime() }).nullable(),
});
export type TransactionDto = z.infer<typeof transactionDtoSchema>;

/** Conferência (`/preview`) e resultado do registro/estorno: posição antes e depois, P&L realizado da venda e o caixa. */
export const ledgerPlanSchema = z.object({
  before: holdingSnapshotSchema,
  after: holdingSnapshotSchema,
  realizedPnl: money.nullable(),
  cashEffect: money,
  cashBefore: money,
  cashAfter: money,
});
export type LedgerPlanDto = z.infer<typeof ledgerPlanSchema>;

export const createTransactionResponseSchema = ledgerPlanSchema.extend({ transaction: transactionDtoSchema });
export type CreateTransactionResponse = z.infer<typeof createTransactionResponseSchema>;

export const reverseTransactionResponseSchema = ledgerPlanSchema.extend({ transaction: transactionDtoSchema });
export type ReverseTransactionResponse = z.infer<typeof reverseTransactionResponseSchema>;

export const transactionListSchema = z.object({ data: z.array(transactionDtoSchema), nextCursor: z.string().nullable() });
export type TransactionList = z.infer<typeof transactionListSchema>;

export const cashLedgerEntryDtoSchema = z.object({
  id: z.uuid(),
  entryType: z.enum(["BUDGET_SET", "OPENING_BALANCE", "CASH_RECONCILIATION", "TRANSACTION", "REVERSAL"]),
  amount: money,
  reason: z.string(),
  occurredAt: z.iso.datetime(),
  transactionId: z.uuid().nullable(),
  reversalId: z.uuid().nullable(),
});
export const cashLedgerListSchema = z.object({ data: z.array(cashLedgerEntryDtoSchema) });
export type CashLedgerEntryDto = z.infer<typeof cashLedgerEntryDtoSchema>;

/**
 * Um lado (antes/depois) da auditoria: posição + caixa, sempre com dinheiro em string decimal (revisão de 12/11/2026: antes era
 * `unknown` e a tela lia com cast). Registro: `realizedPnl`/`cashEffect` só no depois; estorno leva `transactionId` do original.
 */
export const auditSnapshotSchema = z.object({
  transactionId: z.uuid().optional(),
  holding: holdingSnapshotSchema,
  cash: money,
  realizedPnl: money.nullable().optional(),
  cashEffect: money.optional(),
});
export type AuditSnapshotDto = z.infer<typeof auditSnapshotSchema>;

export const auditLogDtoSchema = z.object({
  id: z.uuid(),
  occurredAt: z.iso.datetime(),
  actor: z.string(),
  action: z.enum(["TRANSACTION_CREATED", "TRANSACTION_REVERSED"]),
  entityType: z.enum(["transaction", "transaction_reversal"]),
  entityId: z.uuid(),
  reason: z.string().nullable(),
  before: auditSnapshotSchema.nullable(),
  after: auditSnapshotSchema.nullable(),
  correlationId: z.string().nullable(),
});
export const auditLogListSchema = z.object({ data: z.array(auditLogDtoSchema) });
export type AuditLogDto = z.infer<typeof auditLogDtoSchema>;

/** `GET /transactions?limit=&cursor=` (cursor = id do último item da página anterior). */
export const transactionHistoryQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.uuid().optional(),
});
export const auditQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(200).default(50) });
export const transactionIdParamsSchema = z.object({ id: z.uuid() });
