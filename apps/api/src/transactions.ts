import {
  PLAN_SYMBOL,
  auditSnapshotSchema,
  executionSymbolOf,
  type AuditLogDto,
  type CashLedgerEntryDto,
  type CreateTransactionInput,
  type CreateTransactionResponse,
  type LedgerPlanDto,
  type ReverseTransactionResponse,
  type TransactionDto,
  type TransactionList,
} from "@bbdc/contracts";
import type { AuditLogRow, LedgerWriter, StoredCashEntry, StoredTransaction, TransactionHistoryPage } from "@bbdc/database";
import { checkDraftAmounts, planCash, planReversal, planTransaction, saoPauloDate, toFixed2, type CashLedgerEntry, type LedgerError, type LedgerPlan } from "@bbdc/domain";
import { createHash } from "node:crypto";

// Ticket 11: caso de uso dos lançamentos (DR-05/06/17). Regras no @bbdc/domain; aqui orquestração, mensagens pt-BR e auditoria.

/** O que o caso de uso precisa do banco; o `Database` de @bbdc/database a satisfaz estruturalmente. */
export interface TransactionsPort {
  writeLedger<T>(work: (writer: LedgerWriter) => Promise<T>): Promise<T>;
  listTransactionHistory(page: { limit: number; cursor: string | null }): Promise<TransactionHistoryPage>;
  listCashEntries(): Promise<StoredCashEntry[]>;
  listAuditLogs(limit: number): Promise<AuditLogRow[]>;
}

export interface LedgerContext {
  now: Date;
  /** Quem fez (single-user: o investidor e a sessão do aparelho). */
  actor: string;
  correlationId: string;
}

export type Outcome<T> = { ok: true; status: 200 | 201; body: T } | { ok: false; status: 400 | 404 | 409 | 422; title: string; detail: string };

const refuse = (status: 404 | 409 | 422, title: string, detail: string): Outcome<never> => ({ ok: false, status, title, detail });

/** Reais em pt-BR só para as mensagens (`"1234.50"` ⇒ `"1.234,50"`). */
function brl(value: string): string {
  const [int = "0", dec = "00"] = toFixed2(value).replace("-", "").split(".");
  return `${value.startsWith("-") ? "−" : ""}${int.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${dec}`;
}
const dayMonthYear = (isoDate: string) => isoDate.split("-").reverse().join("/");

const TYPE_TEXT: Record<CreateTransactionInput["type"], string> = {
  BUY: "Compra",
  SELL: "Venda",
  DIVIDEND: "Dividendo",
  JCP: "JCP",
  SPLIT: "Desdobramento",
  REVERSE_SPLIT: "Grupamento",
  BONUS: "Bonificação",
};

function refusalOf(error: LedgerError): Outcome<never> {
  if (error.code === "NOT_FOUND") return refuse(404, "Lançamento não encontrado", "Esse lançamento não existe ou já foi estornado.");
  if (error.code === "NO_CASH_MOVEMENT") {
    return refuse(
      422,
      "Estorno recusado",
      "Este lançamento não tem movimento de caixa gravado (é o lançamento inicial: o saldo de abertura já veio sem ele). Estornar tiraria as ações sem devolver o dinheiro ao caixa.",
    );
  }
  const when = error.tradeDate ? ` em ${dayMonthYear(error.tradeDate)}` : "";
  return refuse(
    422,
    "O livro não fecha",
    `A posição tinha ${error.available} ações${when}; não dá para retirar ${error.requested}. Confira a quantidade ou os lançamentos anteriores.`,
  );
}

/** Conferências que não dependem do livro: valores, data e horário de execução. */
function checkInput(input: CreateTransactionInput, now: Date): Outcome<never> | null {
  if (input.executedAt) {
    const executedDay = saoPauloDate(new Date(input.executedAt));
    if (executedDay !== input.tradeDate) {
      return refuse(422, "Data não confere", `O horário de execução é de ${dayMonthYear(executedDay)}, mas o pregão informado é ${dayMonthYear(input.tradeDate)}.`);
    }
  }
  const check = checkDraftAmounts({ ...input }, saoPauloDate(now));
  if (check.ok) return null;
  switch (check.code) {
    case "FUTURE_TRADE_DATE":
      return refuse(422, "Data no futuro", "O pregão informado está no futuro: só lance o que já aconteceu.");
    case "AMOUNT_REQUIRED":
      return refuse(422, "Valor obrigatório", "Informe o valor total, maior que zero.");
    case "EVENT_WITH_AMOUNT":
      return refuse(422, "Evento sem valor", "Desdobramento, grupamento e bonificação não têm valor, preço nem taxa: o custo total é preservado (DR-17).");
    case "TOTAL_MISMATCH": {
      const sign = input.type === "BUY" ? "+" : "−";
      return refuse(
        422,
        "Total não confere",
        `${input.quantity} × R$ ${brl(input.unitPrice ?? "0")} ${sign} taxas R$ ${brl(input.fees ?? "0")} = R$ ${brl(check.expectedTotal)}, mas o total informado é R$ ${brl(input.totalAmount)}.`,
      );
    }
  }
}

/** Mesmo corpo ⇒ mesma impressão digital (ordem de campos e formato do horário normalizados). */
function fingerprintOf(input: CreateTransactionInput): string {
  const canonical = [
    input.type,
    input.market,
    input.quantity,
    input.unitPrice ?? null,
    input.fees ?? null,
    input.totalAmount,
    input.tradeDate,
    input.executedAt ? new Date(input.executedAt).toISOString() : null,
    input.note?.trim() || null,
  ];
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

function planDto(plan: Extract<LedgerPlan, { ok: true }>, cashLedger: readonly CashLedgerEntry[]): LedgerPlanDto {
  return { before: plan.before, after: plan.after, realizedPnl: plan.realizedPnl, cashEffect: plan.cashEffect, ...planCash(cashLedger, plan.cashEffect) };
}

export function toTransactionDto(stored: StoredTransaction): TransactionDto {
  return {
    id: stored.id,
    type: stored.type,
    symbol: stored.symbol,
    market: stored.market,
    executionSymbol: stored.executionSymbol,
    quantity: stored.quantity,
    unitPrice: stored.unitPrice === null ? null : toFixed2(stored.unitPrice),
    fees: stored.fees === null ? null : toFixed2(stored.fees),
    totalAmount: toFixed2(stored.totalAmount),
    tradeDate: stored.tradeDate,
    executedAt: stored.executedAt?.toISOString() ?? null,
    note: stored.note,
    createdAt: stored.createdAt.toISOString(),
    cashEffect: stored.cashEffect === null ? null : toFixed2(stored.cashEffect),
    reversal: stored.reversal ? { id: stored.reversal.id, reason: stored.reversal.reason, createdAt: stored.reversal.createdAt.toISOString() } : null,
  };
}

/** Plano de um lançamento novo, lido sob a trava do livro (não grava nada). */
async function planNew(writer: LedgerWriter, input: CreateTransactionInput): Promise<Outcome<LedgerPlanDto>> {
  const ledger = await writer.effectiveTransactions();
  const plan = planTransaction(ledger, { type: input.type, symbol: PLAN_SYMBOL, quantity: input.quantity, totalAmount: input.totalAmount, tradeDate: input.tradeDate });
  if (!plan.ok) return refusalOf(plan.error);
  return { ok: true, status: 200, body: planDto(plan, await writer.cashLedger()) };
}

/** `POST /transactions/preview`: a tela de conferência mostra o antes/depois calculado pelo servidor antes de confirmar. */
export async function previewTransaction(port: TransactionsPort, input: CreateTransactionInput, now: Date): Promise<Outcome<LedgerPlanDto>> {
  return checkInput(input, now) ?? port.writeLedger((writer) => planNew(writer, input));
}

/** `POST /transactions`: lançamento + movimento de caixa + auditoria, juntos ou nada (DR-06). Idempotente pela chave. */
export async function createTransaction(
  port: TransactionsPort,
  input: CreateTransactionInput,
  idempotencyKey: string,
  { now, actor, correlationId }: LedgerContext,
): Promise<Outcome<CreateTransactionResponse>> {
  const fingerprint = fingerprintOf(input);

  return port.writeLedger(async (writer): Promise<Outcome<CreateTransactionResponse>> => {
    // A chave decide primeiro (spec 050): corpo diferente ⇒ 409, mesmo que as regras também o recusassem.
    const existing = await writer.findTransactionByIdempotencyKey(idempotencyKey);
    if (existing) {
      if (existing.requestFingerprint !== fingerprint) {
        return refuse(409, "Chave já usada", "Esta Idempotency-Key já registrou outro lançamento. Recarregue a tela antes de lançar de novo.");
      }
      return { ok: true, status: 201, body: { ...replayedPlan(await writer.auditOf("TRANSACTION_CREATED", existing.id)), transaction: toTransactionDto(existing) } };
    }

    const invalid = checkInput(input, now);
    if (invalid) return invalid;
    const planned = await planNew(writer, input);
    if (!planned.ok) return planned;
    const plan = planned.body;
    const executedAt = input.executedAt ? new Date(input.executedAt) : null;
    const note = input.note?.trim() || null;
    const stored = await writer.insertTransaction(
      {
        type: input.type,
        symbol: PLAN_SYMBOL,
        market: input.market,
        executionSymbol: executionSymbolOf(input.market),
        quantity: input.quantity,
        unitPrice: input.unitPrice ?? null,
        fees: input.fees ?? null,
        totalAmount: input.totalAmount,
        tradeDate: input.tradeDate,
        executedAt,
        note,
        idempotencyKey,
        requestFingerprint: fingerprint,
      },
      plan.cashEffect === "0.00"
        ? null
        : {
            amount: plan.cashEffect,
            reason: `${TYPE_TEXT[input.type]} de ${input.quantity} ${executionSymbolOf(input.market)} em ${dayMonthYear(input.tradeDate)}.`,
            occurredAt: executedAt ?? now,
          },
    );
    await writer.insertAudit({
      actor,
      action: "TRANSACTION_CREATED",
      entityType: "transaction",
      entityId: stored.id,
      reason: note,
      before: { holding: plan.before, cash: plan.cashBefore },
      after: { holding: plan.after, cash: plan.cashAfter, realizedPnl: plan.realizedPnl, cashEffect: plan.cashEffect },
      correlationId,
    });
    return { ok: true, status: 201, body: { ...plan, transaction: toTransactionDto(stored) } };
  });
}

/** A resposta de uma repetição idempotente sai da auditoria gravada junto com o lançamento (o mesmo antes/depois). */
function replayedPlan(audit: AuditLogRow | null): LedgerPlanDto {
  // Lançamento e auditoria são gravados na mesma transação: sem auditoria, o livro está corrompido (500, nunca resposta pela metade).
  if (!audit?.before || !audit.after) throw new Error("Lançamento sem registro de auditoria: livro inconsistente.");
  const before = auditSnapshotSchema.parse(audit.before);
  const after = auditSnapshotSchema.required({ cashEffect: true }).parse(audit.after);
  return { before: before.holding, after: after.holding, realizedPnl: after.realizedPnl ?? null, cashEffect: after.cashEffect, cashBefore: before.cash, cashAfter: after.cash };
}

/** `POST /transactions/{id}/reversal` (DR-06): o original fica no histórico, marcado; o caixa recebe o inverso do movimento dele. */
export async function reverseTransaction(port: TransactionsPort, transactionId: string, reason: string, { now, actor, correlationId }: LedgerContext): Promise<Outcome<ReverseTransactionResponse>> {
  return port.writeLedger(async (writer): Promise<Outcome<ReverseTransactionResponse>> => {
    const stored = await writer.findTransaction(transactionId);
    if (!stored) return refuse(404, "Lançamento não encontrado", "Esse lançamento não existe.");
    if (stored.reversal) {
      return refuse(409, "Já estornado", `Este lançamento já foi estornado em ${dayMonthYear(saoPauloDate(stored.reversal.createdAt))}: “${stored.reversal.reason}”.`);
    }
    // O caixa desfaz exatamente o movimento GRAVADO com o original (domínio, DR-06).
    const plan = planReversal(await writer.effectiveTransactions(), transactionId, stored.cashEffect);
    if (!plan.ok) return refusalOf(plan.error);
    const dto = planDto(plan, await writer.cashLedger());
    const cashEffect = dto.cashEffect;
    const reversal = await writer.insertReversal(
      transactionId,
      reason,
      cashEffect === "0.00" ? null : { amount: cashEffect, reason: `Estorno: ${reason}`, occurredAt: now },
    );
    await writer.insertAudit({
      actor,
      action: "TRANSACTION_REVERSED",
      entityType: "transaction_reversal",
      entityId: reversal.id,
      reason,
      before: { transactionId, holding: dto.before, cash: dto.cashBefore },
      after: { transactionId, holding: dto.after, cash: dto.cashAfter, cashEffect },
      correlationId,
    });
    return { ok: true, status: 201, body: { ...dto, transaction: toTransactionDto({ ...stored, reversal: { id: reversal.id, reason, createdAt: reversal.createdAt } }) } };
  });
}

export async function getTransactionHistory(port: TransactionsPort, page: { limit: number; cursor: string | null }): Promise<TransactionList> {
  const { rows, nextCursor } = await port.listTransactionHistory(page);
  return { data: rows.map(toTransactionDto), nextCursor };
}

export async function getCashLedger(port: TransactionsPort): Promise<{ data: CashLedgerEntryDto[] }> {
  const entries = await port.listCashEntries();
  return {
    data: entries.map((e) => ({
      id: e.id,
      entryType: e.entryType,
      amount: toFixed2(e.amount),
      reason: e.reason,
      occurredAt: e.occurredAt.toISOString(),
      transactionId: e.transactionId,
      reversalId: e.reversalId,
    })),
  };
}

export async function getAuditLogs(port: TransactionsPort, limit: number): Promise<{ data: AuditLogDto[] }> {
  const rows = await port.listAuditLogs(limit);
  return {
    data: rows.map((row) => ({
      id: row.id,
      occurredAt: row.occurredAt.toISOString(),
      actor: row.actor,
      action: row.action,
      entityType: row.entityType,
      entityId: row.entityId,
      reason: row.reason,
      before: row.before && auditSnapshotSchema.parse(row.before),
      after: row.after && auditSnapshotSchema.parse(row.after),
      correlationId: row.correlationId,
    })),
  };
}
