import { Decimal } from "./decimal.js";
import type { NormalizedQuote, QuoteSource } from "./market-data.js";

export const MANUAL_SOURCE: QuoteSource = { name: "MANUAL", plan: null, declaredDelaySeconds: null, termsUrl: null };

/** Tolerância de relógio para horário no futuro (ADR-0006 §7). */
const CLOCK_TOLERANCE_MS = 60_000;
/** São Paulo: UTC−3 fixo (sem horário de verão desde 2019). */
const SAO_PAULO_OFFSET = "-03:00";

const PRICE = /^(\d+)[.,](\d{2})$/;
const OBSERVED_AT = /^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})$/;

export interface ManualQuoteInput {
  /** Preço digitado, com vírgula ou ponto e 2 casas: "13,42". */
  price: string;
  /** Horário do negócio informado pelo investidor, em São Paulo: "09/11/2026 16:39". */
  observedAt: string;
}

export type ManualQuoteError = "INVALID_PRICE" | "INVALID_TIMESTAMP" | "FUTURE_TIMESTAMP";
export type ManualQuoteResult = { ok: true; quote: NormalizedQuote } | { ok: false; error: ManualQuoteError };

function parseObservedAt(text: string): Date | null {
  const match = OBSERVED_AT.exec(text);
  if (!match) return null;
  const [, day, month, year, hour, minute] = match;
  const iso = `${year}-${month}-${day}T${hour}:${minute}:00.000${SAO_PAULO_OFFSET}`;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  // Rejeita datas que o JS "corrige" (31/02 ⇒ 03/03, 24:00 ⇒ dia seguinte): os campos precisam bater.
  const local = new Date(date.getTime() - 3 * 3_600_000);
  const same =
    local.getUTCFullYear() === Number(year) &&
    local.getUTCMonth() + 1 === Number(month) &&
    local.getUTCDate() === Number(day) &&
    local.getUTCHours() === Number(hour) &&
    local.getUTCMinutes() === Number(minute);
  return same ? date : null;
}

/**
 * Cotação manual de BBDC3 (lote padrão) digitada pelo investidor (ADR-0005, spec 040).
 * O horário é obrigatório e vira o `marketTimestamp`; a semântica fica `UNKNOWN` (é o que foi observado).
 */
export function parseManualQuote({ price, observedAt }: ManualQuoteInput, now: Date): ManualQuoteResult {
  const priceMatch = PRICE.exec(price.trim());
  if (!priceMatch) return { ok: false, error: "INVALID_PRICE" };
  const value = new Decimal(`${priceMatch[1]}.${priceMatch[2]}`);
  if (value.lessThanOrEqualTo(0)) return { ok: false, error: "INVALID_PRICE" };

  const marketTimestamp = parseObservedAt(observedAt.trim());
  if (!marketTimestamp) return { ok: false, error: "INVALID_TIMESTAMP" };
  if (marketTimestamp.getTime() > now.getTime() + CLOCK_TOLERANCE_MS) return { ok: false, error: "FUTURE_TIMESTAMP" };

  return {
    ok: true,
    quote: {
      symbol: "BBDC3",
      market: "LOTE_PADRAO",
      price: value.toFixed(2),
      previousClose: null,
      priceType: "LAST_TRADE",
      marketTimestamp,
      timestampSemantics: "UNKNOWN",
      receivedAt: now,
      source: MANUAL_SOURCE,
    },
  };
}
