import { lastClosedSession, marketClock, type B3Calendar } from "./market-calendar.js";

/** GLOSSARY: Qualidade do dado. `AO_VIVO_VERIFICADO` exige contrato de tempo real (inalcançável no MVP). */
export type DataQuality = "AO_VIVO_VERIFICADO" | "ATRASADO" | "ULTIMO_FECHAMENTO" | "DESATUALIZADO" | "INDISPONIVEL";

export interface FreshnessInput {
  marketTimestamp: Date | null;
  /** Atraso declarado pela fonte; `null` (manual, fake) conta como zero. */
  declaredDelaySeconds: number | null;
}

/** Tolerância de relógio para horário no futuro (ADR-0006 §7). */
const CLOCK_TOLERANCE_MS = 60_000;
const MIN_TOLERANCE_SECONDS = 600;

/**
 * Classifica a cotação pela tabela da spec 040 (ordem importa). Sem contrato de tempo real no MVP,
 * nada vira `AO_VIVO_VERIFICADO`; calendário não configurado ⇒ não dá para confirmar ⇒ `DESATUALIZADO`.
 */
export function classifyFreshness({ marketTimestamp, declaredDelaySeconds }: FreshnessInput, now: Date, calendar: B3Calendar): DataQuality {
  if (!marketTimestamp) return "INDISPONIVEL";
  if (marketTimestamp.getTime() > now.getTime() + CLOCK_TOLERANCE_MS) return "INDISPONIVEL";

  const clock = marketClock(now, calendar);
  if (!clock.configured) return "DESATUALIZADO";

  const isOpen = clock.status === "ABERTO" || clock.status === "CALL_FECHAMENTO";
  if (!isOpen) {
    const session = lastClosedSession(now, calendar);
    if (session && marketTimestamp.getTime() >= session.closingCallStart.getTime()) return "ULTIMO_FECHAMENTO";
    return "DESATUALIZADO";
  }

  const delay = declaredDelaySeconds ?? 0;
  const limitSeconds = delay + Math.max(MIN_TOLERANCE_SECONDS, delay / 2);
  const ageSeconds = (now.getTime() - marketTimestamp.getTime()) / 1000;
  return ageSeconds <= limitSeconds ? "ATRASADO" : "DESATUALIZADO";
}
