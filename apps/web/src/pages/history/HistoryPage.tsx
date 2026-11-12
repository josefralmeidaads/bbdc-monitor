import { NegativeCashNotice } from "../../NegativeCashNotice.js";
import {
  auditLogListSchema,
  cashLedgerListSchema,
  createTransactionResponseSchema,
  executionSymbolOf,
  ledgerPlanSchema,
  problemSchema,
  reverseTransactionResponseSchema,
  transactionListSchema,
  type AuditLogDto,
  type CashLedgerEntryDto,
  type CreateTransactionInput,
  type LedgerPlanDto,
  type TransactionDto,
  type TransactionType,
} from "@bbdc/contracts";
import { Badge, Button, EmptyState, ErrorState, Fact, FactList, Page, Section, Skeleton } from "@bbdc/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { apiFetch } from "../../auth.js";
import { formatBrl, formatDateTime, formatDateTimeSeconds, formatSessionDate, formatSignedBrl, parseMoneyInput, saoPauloSessionDate } from "../../format.js";

// Ticket 11: registrar compra/venda/provento/evento com conferência, ver o histórico, estornar com motivo e ver a auditoria.
// Toda conta é do servidor (`/preview`); a tela só converte texto e mostra o antes/depois que ele devolve.

const TYPE_LABEL: Record<TransactionType, string> = {
  BUY: "Compra",
  SELL: "Venda",
  DIVIDEND: "Dividendo",
  JCP: "JCP (juros sobre capital próprio)",
  SPLIT: "Desdobramento",
  REVERSE_SPLIT: "Grupamento",
  BONUS: "Bonificação",
};
const QUANTITY_LABEL: Record<TransactionType, string> = {
  BUY: "Quantidade de ações",
  SELL: "Quantidade de ações",
  DIVIDEND: "Ações com direito",
  JCP: "Ações com direito",
  SPLIT: "Ações recebidas",
  REVERSE_SPLIT: "Ações retiradas",
  BONUS: "Ações recebidas",
};
const TOTAL_LABEL: Partial<Record<TransactionType, string>> = {
  BUY: "Valor total pago (com taxas)",
  SELL: "Valor líquido recebido (já sem taxas)",
  DIVIDEND: "Valor líquido recebido",
  JCP: "Valor líquido recebido",
};
const EVENTS: ReadonlySet<TransactionType> = new Set(["SPLIT", "REVERSE_SPLIT", "BONUS"]);
const TRADES: ReadonlySet<TransactionType> = new Set(["BUY", "SELL"]);

const FIELD =
  "min-h-11 w-full rounded-sm border border-rule-strong bg-sheet px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

async function problemText(response: Response, fallback: string): Promise<string> {
  const problem = problemSchema.safeParse(await response.json().catch(() => null));
  return problem.success ? problem.data.detail : fallback;
}

async function getJson<T>(url: string, parse: (body: unknown) => T, signal: AbortSignal): Promise<T> {
  const response = await apiFetch(url, { signal });
  if (!response.ok) throw new Error(`GET ${url} respondeu ${response.status}`);
  return parse(await response.json());
}

async function postJson<T>(url: string, body: unknown, parse: (body: unknown) => T, headers: Record<string, string> = {}): Promise<T> {
  const response = await apiFetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(await problemText(response, `Não foi possível concluir (HTTP ${response.status}).`));
  return parse(await response.json());
}

const TRANSACTIONS_KEY = ["transactions"] as const;
const CASH_LEDGER_KEY = ["cash-ledger"] as const;
const AUDIT_LOGS_KEY = ["audit-logs"] as const;

export function HistoryPage() {
  const transactions = useQuery({
    queryKey: TRANSACTIONS_KEY,
    queryFn: ({ signal }) => getJson("/api/v1/transactions?limit=100", (b) => transactionListSchema.parse(b), signal),
  });
  const cash = useQuery({ queryKey: CASH_LEDGER_KEY, queryFn: ({ signal }) => getJson("/api/v1/cash-ledger", (b) => cashLedgerListSchema.parse(b), signal) });
  const audit = useQuery({ queryKey: AUDIT_LOGS_KEY, queryFn: ({ signal }) => getJson("/api/v1/audit-logs", (b) => auditLogListSchema.parse(b), signal) });

  return (
    <Page title="Histórico">
      <p className="m-0 max-w-160 text-ink-2">
        Registra o que você <strong className="text-ink">já fez na XP</strong>. O app nunca envia ordem. Nada é apagado: correção é estorno, com motivo.
      </p>
      <Section question="O que você quer lançar?" id="lancar">
        <NewEntryForm />
      </Section>
      <Section question="Quais lançamentos já existem?" id="lancamentos" busy={transactions.isPending}>
        <Loaded query={transactions} empty="Nenhum lançamento ainda.">
          {(list) => (
            <ul className="m-0 grid list-none gap-3 p-0">
              {list.data.map((tx) => (
                <TransactionItem key={tx.id} tx={tx} />
              ))}
            </ul>
          )}
        </Loaded>
      </Section>
      <Section question="Como o caixa mudou?" id="caixa" busy={cash.isPending}>
        <Loaded query={cash} empty="Nenhum movimento de caixa.">
          {(list) => <CashList entries={list.data} />}
        </Loaded>
      </Section>
      <Section question="Quem mudou o quê?" id="auditoria" busy={audit.isPending}>
        <Loaded query={audit} empty="Nenhuma mudança registrada pelo app ainda (o lançamento inicial veio da configuração).">
          {(list) => <AuditList entries={list.data} />}
        </Loaded>
      </Section>
    </Page>
  );
}

function Loaded<T extends { data: readonly unknown[] }>({
  query,
  empty,
  children,
}: {
  query: { isPending: boolean; isError: boolean; data: T | undefined };
  empty: string;
  children: (data: T) => ReactNode;
}) {
  if (query.isPending) return <Skeleton chars={24} />;
  if (query.isError || !query.data) return <ErrorState title="Não foi possível carregar.">Confira se a API está no ar e recarregue a página.</ErrorState>;
  if (query.data.data.length === 0) return <EmptyState title={empty}>{null}</EmptyState>;
  return <>{children(query.data)}</>;
}

interface FormState {
  type: TransactionType;
  market: CreateTransactionInput["market"];
  tradeDate: string;
  time: string;
  quantity: string;
  unitPrice: string;
  fees: string;
  total: string;
  note: string;
}

const today = () => saoPauloSessionDate(new Date().toISOString());
const initialForm = (): FormState => ({ type: "BUY", market: "FRACIONARIO", tradeDate: today(), time: "", quantity: "", unitPrice: "", fees: "", total: "", note: "" });

/** Texto do formulário ⇒ corpo do contrato. Só conversão de texto; erro de digitação vira mensagem, nunca palpite. */
function toInput(form: FormState): { ok: true; input: CreateTransactionInput } | { ok: false; message: string } {
  if (!/^\d+$/.test(form.quantity.trim()) || Number(form.quantity) <= 0) return { ok: false, message: "Quantidade: número inteiro maior que zero." };
  const event = EVENTS.has(form.type);
  const trade = TRADES.has(form.type);
  const unitPrice = trade && form.unitPrice.trim() ? parseMoneyInput(form.unitPrice) : null;
  if (trade && form.unitPrice.trim() && !unitPrice) return { ok: false, message: "Preço por ação: use o formato 13,54." };
  const fees = trade && form.fees.trim() ? parseMoneyInput(form.fees) : null;
  if (trade && form.fees.trim() && !fees) return { ok: false, message: "Taxas: use o formato 0,14 (ou deixe em branco)." };
  const total = event ? "0.00" : parseMoneyInput(form.total);
  if (!total) return { ok: false, message: `${TOTAL_LABEL[form.type] ?? "Valor"}: use o formato 473,90.` };
  if (form.time && !/^\d{2}:\d{2}(:\d{2})?$/.test(form.time)) return { ok: false, message: "Horário: use hh:mm ou hh:mm:ss." };
  const time = form.time.length === 5 ? `${form.time}:00` : form.time;
  return {
    ok: true,
    input: {
      type: form.type,
      market: form.market,
      quantity: Number(form.quantity),
      unitPrice,
      fees,
      totalAmount: total,
      tradeDate: form.tradeDate,
      executedAt: time ? `${form.tradeDate}T${time}-03:00` : null,
      note: form.note.trim() || null,
    },
  };
}

function NewEntryForm() {
  const queryClient = useQueryClient();
  const ids = { type: useId(), date: useId(), time: useId(), qty: useId(), price: useId(), fees: useId(), total: useId(), note: useId(), error: useId() };
  const [form, setForm] = useState<FormState>(initialForm);
  const [inputError, setInputError] = useState<string | null>(null);
  const [review, setReview] = useState<{ input: CreateTransactionInput; plan: LedgerPlanDto } | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // Uma chave por conferência: confirmar de novo (rede caiu) não duplica; mudar o formulário gera outra.
  const idempotencyKey = useRef<string | null>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setReview(null);
    setDone(null);
  };

  const preview = useMutation({
    mutationFn: (input: CreateTransactionInput) => postJson("/api/v1/transactions/preview", input, (b) => ledgerPlanSchema.parse(b)),
    onSuccess: (plan, input) => {
      idempotencyKey.current = crypto.randomUUID();
      setReview({ input, plan });
    },
  });
  const create = useMutation({
    mutationFn: (input: CreateTransactionInput) =>
      postJson("/api/v1/transactions", input, (b) => createTransactionResponseSchema.parse(b), { "idempotency-key": idempotencyKey.current ?? crypto.randomUUID() }),
    onSuccess: async (result) => {
      setDone(`${TYPE_LABEL[result.transaction.type]} de ${result.transaction.quantity} ${result.transaction.executionSymbol} registrada.`);
      setReview(null);
      setForm(initialForm());
      idempotencyKey.current = null;
      await queryClient.invalidateQueries();
    },
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setDone(null);
    const parsed = toInput(form);
    setInputError(parsed.ok ? null : parsed.message);
    if (parsed.ok) preview.mutate(parsed.input);
  };

  const event = EVENTS.has(form.type);
  const trade = TRADES.has(form.type);
  const error = inputError ?? (preview.isError ? preview.error.message : null);

  return (
    <div className="grid max-w-160 gap-4">
      <form onSubmit={submit} className="grid gap-4" noValidate aria-describedby={error ? ids.error : undefined}>
        <div className="grid gap-1.5">
          <label htmlFor={ids.type} className="font-semibold text-ink">
            Tipo de lançamento
          </label>
          <select id={ids.type} className={FIELD} value={form.type} onChange={(e) => set("type", e.target.value as TransactionType)}>
            {Object.entries(TYPE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        {trade && (
          <fieldset className="m-0 grid gap-2 border-0 p-0">
            <legend className="mb-1.5 p-0 font-semibold text-ink">Onde foi executado</legend>
            {(
              [
                ["FRACIONARIO", "Fracionário (BBDC3F)"],
                ["LOTE_PADRAO", "Lote padrão (BBDC3)"],
              ] as const
            ).map(([value, label]) => (
              <label key={value} className="flex min-h-11 items-center gap-3 text-ink">
                <input type="radio" name="market" value={value} checked={form.market === value} onChange={() => set("market", value)} className="size-5 accent-primary" />
                {label}
              </label>
            ))}
          </fieldset>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <label htmlFor={ids.date} className="font-semibold text-ink">
              Pregão
            </label>
            <input id={ids.date} type="date" className={FIELD} value={form.tradeDate} max={today()} required onChange={(e) => set("tradeDate", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor={ids.time} className="font-semibold text-ink">
              Horário da execução <span className="font-normal text-ink-3">(opcional)</span>
            </label>
            <input id={ids.time} type="time" step={1} className={FIELD} value={form.time} onChange={(e) => set("time", e.target.value)} />
          </div>
        </div>
        <div className="grid gap-1.5">
          <label htmlFor={ids.qty} className="font-semibold text-ink">
            {QUANTITY_LABEL[form.type]}
          </label>
          <input id={ids.qty} inputMode="numeric" autoComplete="off" className={FIELD} value={form.quantity} onChange={(e) => set("quantity", e.target.value)} />
        </div>
        {trade && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <label htmlFor={ids.price} className="font-semibold text-ink">
                Preço por ação <span className="font-normal text-ink-3">(opcional)</span>
              </label>
              <input id={ids.price} inputMode="decimal" autoComplete="off" placeholder="13,54" className={FIELD} value={form.unitPrice} onChange={(e) => set("unitPrice", e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <label htmlFor={ids.fees} className="font-semibold text-ink">
                Taxas <span className="font-normal text-ink-3">(opcional)</span>
              </label>
              <input id={ids.fees} inputMode="decimal" autoComplete="off" placeholder="0,00" className={FIELD} value={form.fees} onChange={(e) => set("fees", e.target.value)} />
            </div>
          </div>
        )}
        {!event && (
          <div className="grid gap-1.5">
            <label htmlFor={ids.total} className="font-semibold text-ink">
              {TOTAL_LABEL[form.type]}
            </label>
            <input id={ids.total} inputMode="decimal" autoComplete="off" placeholder="473,90" className={FIELD} value={form.total} onChange={(e) => set("total", e.target.value)} />
            {trade && <p className="m-0 text-note text-ink-3">Com preço preenchido, o total precisa fechar com quantidade × preço {form.type === "BUY" ? "+" : "−"} taxas.</p>}
          </div>
        )}
        {event && <p className="m-0 text-note text-ink-3">Desdobramento, grupamento e bonificação só mudam a quantidade: o custo total fica igual e o caixa não muda.</p>}
        <div className="grid gap-1.5">
          <label htmlFor={ids.note} className="font-semibold text-ink">
            Observação <span className="font-normal text-ink-3">(opcional)</span>
          </label>
          <textarea id={ids.note} rows={2} maxLength={500} className={`${FIELD} py-2`} value={form.note} onChange={(e) => set("note", e.target.value)} />
        </div>
        {error && (
          <div id={ids.error}>
            <ErrorState title="Confira o lançamento.">{error}</ErrorState>
          </div>
        )}
        <Button variant="secondary" type="submit" disabled={preview.isPending}>
          {preview.isPending ? "Conferindo…" : "Conferir antes de registrar"}
        </Button>
      </form>

      {review && (
        <section aria-labelledby="conferencia" className="grid gap-3 rounded-md border border-rule-strong bg-sheet p-4">
          <h3 id="conferencia" className="m-0 text-answer font-semibold">
            Confira: {TYPE_LABEL[review.input.type].toLowerCase()} de {review.input.quantity} {executionSymbolOf(review.input.market)} em {formatSessionDate(review.input.tradeDate)}
          </h3>
          <PlanTable plan={review.plan} />
          <NegativeCashNotice balance={review.plan.cashAfter} when="after" />
          <p className="m-0 text-note text-ink-3">Calculado pelo servidor com o livro atual. Nada foi gravado ainda.</p>
          {create.isError && <ErrorState title="Não foi registrado.">{create.error.message}</ErrorState>}
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" disabled={create.isPending} onClick={() => create.mutate(review.input)}>
              {create.isPending ? "Registrando…" : "Registrar lançamento"}
            </Button>
            <Button variant="ghost" disabled={create.isPending} onClick={() => setReview(null)}>
              Voltar e corrigir
            </Button>
          </div>
        </section>
      )}
      {done && (
        <p role="status" className="m-0 font-semibold text-gain">
          {done} A Posição e o caixa já usam este lançamento.
        </p>
      )}
    </div>
  );
}

/** Antes e depois da posição e do caixa, como o servidor calculou (DR-05). */
function PlanTable({ plan }: { plan: LedgerPlanDto }) {
  const rows: Array<[string, ReactNode, ReactNode]> = [
    ["Quantidade", plan.before.quantity, plan.after.quantity],
    ["Custo total", formatBrl(plan.before.actualTotalCost), formatBrl(plan.after.actualTotalCost)],
    ["Preço médio", plan.before.averageCost ? formatBrl(plan.before.averageCost) : "—", plan.after.averageCost ? formatBrl(plan.after.averageCost) : "—"],
    ["Saldo não aplicado", formatBrl(plan.cashBefore), formatBrl(plan.cashAfter)],
  ];
  if (plan.after.realizedPnl !== plan.before.realizedPnl) rows.push(["P&L realizado", formatBrl(plan.before.realizedPnl), formatBrl(plan.after.realizedPnl)]);
  if (plan.after.incomeReceived !== plan.before.incomeReceived) rows.push(["Proventos recebidos", formatBrl(plan.before.incomeReceived), formatBrl(plan.after.incomeReceived)]);
  return (
    <table className="w-full border-collapse text-left">
      <caption className="sr-only">Posição antes e depois do lançamento</caption>
      <thead>
        <tr className="border-b border-rule text-note text-ink-3">
          <th scope="col" className="py-2 font-normal">
            Item
          </th>
          <th scope="col" className="py-2 text-right font-normal">
            Antes
          </th>
          <th scope="col" className="py-2 text-right font-normal">
            Depois
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, before, after]) => (
          <tr key={label} className="border-b border-rule last:border-b-0">
            <th scope="row" className="py-2 font-normal text-ink-2">
              {label}
            </th>
            <td className="py-2 text-right whitespace-nowrap text-ink-2">{before}</td>
            <td className="py-2 text-right font-semibold whitespace-nowrap text-ink">{after}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row" className="pt-2 font-normal text-ink-2">
            Efeito no caixa
          </th>
          <td colSpan={2} className="pt-2 text-right font-semibold whitespace-nowrap text-ink">
            {formatSignedBrl(plan.cashEffect)}
          </td>
        </tr>
      </tfoot>
    </table>
  );
}

function TransactionItem({ tx }: { tx: TransactionDto }) {
  const queryClient = useQueryClient();
  const reasonId = useId();
  const [reversing, setReversing] = useState(false);
  const [reason, setReason] = useState("");
  const reverse = useMutation({
    mutationFn: () => postJson(`/api/v1/transactions/${tx.id}/reversal`, { reason }, (b) => reverseTransactionResponseSchema.parse(b)),
    onSuccess: async () => {
      setReversing(false);
      setReason("");
      await queryClient.invalidateQueries();
    },
  });
  const when = tx.executedAt ? formatDateTimeSeconds(tx.executedAt) : tx.tradeDate ? formatSessionDate(tx.tradeDate) : "sem data";
  // O lançamento inicial não tem movimento de caixa (o saldo de abertura já veio sem ele): o servidor recusa o estorno.
  const reversible = !tx.reversal && !(tx.cashEffect === null && !EVENTS.has(tx.type));
  const title = `${TYPE_LABEL[tx.type]} · ${tx.quantity} ${tx.executionSymbol}`;

  return (
    <li className="grid gap-2 rounded-md border border-rule bg-sheet p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className={`m-0 text-answer font-semibold ${tx.reversal ? "text-ink-3 line-through" : "text-ink"}`}>{title}</h3>
        {tx.reversal ? <Badge tone="neutral">Estornado</Badge> : <span className="text-note text-ink-3">{when}</span>}
      </div>
      <FactList>
        {tx.unitPrice && <Fact label="Preço por ação">{formatBrl(tx.unitPrice)}</Fact>}
        {tx.fees && <Fact label="Taxas">{formatBrl(tx.fees)}</Fact>}
        {!EVENTS.has(tx.type) && <Fact label={TOTAL_LABEL[tx.type] ?? "Valor"}>{formatBrl(tx.totalAmount)}</Fact>}
        <Fact label="Efeito no caixa" hint={tx.cashEffect === null ? "o saldo de abertura já veio sem este valor" : undefined}>
          {tx.cashEffect === null ? "—" : formatSignedBrl(tx.cashEffect)}
        </Fact>
        <Fact label="Lançado em">{formatDateTime(tx.createdAt)}</Fact>
      </FactList>
      {tx.note && <p className="m-0 text-note text-ink-2">{tx.note}</p>}
      {tx.reversal && (
        <p className="m-0 text-note text-ink-2">
          Estornado em {formatDateTime(tx.reversal.createdAt)}: “{tx.reversal.reason}”. O lançamento continua aqui; só não entra mais na Posição nem no caixa.
        </p>
      )}
      {!tx.reversal && !reversible && (
        <p className="m-0 text-note text-ink-3">Lançamento inicial: não se estorna aqui, porque o caixa de abertura já veio sem ele.</p>
      )}
      {reversible && !reversing && (
        <div>
          <Button variant="ghost" size="compact" onClick={() => setReversing(true)} aria-label={`Estornar: ${title}`}>
            Estornar
          </Button>
        </div>
      )}
      {reversing && (
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (reason.trim().length >= 3) reverse.mutate();
          }}
        >
          <div className="grid gap-1.5">
            <label htmlFor={reasonId} className="font-semibold text-ink">
              Motivo do estorno
            </label>
            <textarea id={reasonId} rows={2} maxLength={500} required className={`${FIELD} py-2`} value={reason} onChange={(e) => setReason(e.target.value)} />
            <p className="m-0 text-note text-ink-3">O lançamento não é apagado: fica marcado como estornado e o caixa recebe o valor de volta.</p>
          </div>
          {reverse.isError && <ErrorState title="Não foi estornado.">{reverse.error.message}</ErrorState>}
          <div className="flex flex-wrap gap-3">
            <Button variant="primary" type="submit" disabled={reverse.isPending || reason.trim().length < 3}>
              {reverse.isPending ? "Estornando…" : "Confirmar estorno"}
            </Button>
            <Button variant="ghost" disabled={reverse.isPending} onClick={() => setReversing(false)}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
    </li>
  );
}

const CASH_LABEL: Record<CashLedgerEntryDto["entryType"], string> = {
  BUDGET_SET: "Orçamento de referência",
  OPENING_BALANCE: "Saldo de abertura",
  CASH_RECONCILIATION: "Reconciliação",
  TRANSACTION: "Lançamento",
  REVERSAL: "Estorno",
};

function CashList({ entries }: { entries: readonly CashLedgerEntryDto[] }) {
  return (
    <FactList>
      {entries.map((entry) => (
        <Fact key={entry.id} label={`${CASH_LABEL[entry.entryType]} · ${formatDateTime(entry.occurredAt)}`} hint={entry.reason}>
          {entry.entryType === "BUDGET_SET" ? formatBrl(entry.amount) : formatSignedBrl(entry.amount)}
        </Fact>
      ))}
    </FactList>
  );
}

const ACTION_LABEL: Record<AuditLogDto["action"], string> = { TRANSACTION_CREATED: "Lançamento registrado", TRANSACTION_REVERSED: "Lançamento estornado" };

function AuditList({ entries }: { entries: readonly AuditLogDto[] }) {
  return (
    <ul className="m-0 grid list-none gap-3 p-0">
      {entries.map((entry) => {
        const { before, after } = entry;
        return (
          <li key={entry.id} className="border-b border-rule pb-3 last:border-b-0">
            <p className="m-0 font-semibold text-ink">
              {ACTION_LABEL[entry.action]} · {formatDateTimeSeconds(entry.occurredAt)}
            </p>
            <p className="m-0 text-note text-ink-3">
              {entry.actor}
              {entry.reason ? ` · “${entry.reason}”` : ""}
            </p>
            <p className="m-0 text-note text-ink-2">
              Quantidade {before?.holding.quantity ?? "—"} → {after?.holding.quantity ?? "—"} · Médio {before?.holding.averageCost ? formatBrl(before.holding.averageCost) : "—"} →{" "}
              {after?.holding.averageCost ? formatBrl(after.holding.averageCost) : "—"} · Caixa {before ? formatBrl(before.cash) : "—"} → {after ? formatBrl(after.cash) : "—"}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
