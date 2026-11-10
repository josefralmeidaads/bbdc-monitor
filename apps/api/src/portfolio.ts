import { DECISION_SUPPORT_DISCLAIMER, PLAN_SYMBOL, type HoldingDto, type PortfolioResponse } from "@bbdc/contracts";
import {
  B3_CALENDAR,
  classifyFreshness,
  computePortfolio,
  type B3Calendar,
  type CashLedgerEntry,
  type MarketSegment,
  type NormalizedQuote,
  type QuoteSourceName,
  type Transaction,
} from "@bbdc/domain";

/** O que o caso de uso precisa do banco; o `Database` de @bbdc/database a satisfaz estruturalmente. */
export interface PortfolioReadPort {
  listTransactions(): Promise<Transaction[]>;
  listCashLedger(): Promise<CashLedgerEntry[]>;
  latestEligibleQuote(
    symbol: string,
    market: MarketSegment,
    options?: { excludeSources?: readonly QuoteSourceName[] },
  ): Promise<(NormalizedQuote & { id: string }) | null>;
}

export interface PortfolioOptions {
  /** Só dev/teste: a fonte FAKE pode marcar a posição. Fora disso ela é ignorada (ticket 09). */
  allowFakeQuotes?: boolean;
  calendar?: B3Calendar;
}

/**
 * Fontes que nunca marcam a posição. BRAPI: desligada em 10/11/2026 (decisão do investidor, ADR-0010) porque
 * carimbava horário recente em preço velho; os snapshots antigos ficam no banco só como histórico.
 */
const NEVER_MARKS: readonly QuoteSourceName[] = ["BRAPI"];

/** A posição é marcada sempre pelo lote padrão, nunca pelo fracionário (ADR-0006 §4). */
const MARK_MARKET: MarketSegment = "LOTE_PADRAO";

const NO_QUOTE_EXPLANATION = `Sem cotação válida de ${PLAN_SYMBOL}. Nenhum preço é estimado ou inventado.`;

/** Monta a resposta de `GET /portfolio` a partir dos livros e do preço elegível (DR-02..04). */
export async function getPortfolio(
  port: PortfolioReadPort,
  now: Date,
  { allowFakeQuotes = false, calendar = B3_CALENDAR }: PortfolioOptions = {},
): Promise<PortfolioResponse> {
  const [transactions, cashLedger, quote] = await Promise.all([
    port.listTransactions(),
    port.listCashLedger(),
    port.latestEligibleQuote(PLAN_SYMBOL, MARK_MARKET, { excludeSources: allowFakeQuotes ? NEVER_MARKS : [...NEVER_MARKS, "FAKE"] }),
  ]);
  const markTimestamp = quote?.marketTimestamp ?? null;
  const dataQuality = quote ? classifyFreshness({ marketTimestamp: markTimestamp, declaredDelaySeconds: quote.source.declaredDelaySeconds }, now, calendar) : null;
  // DR-04: só ATRASADO, ULTIMO_FECHAMENTO e DESATUALIZADO marcam a posição; INDISPONIVEL nunca.
  const usableQuote =
    quote && markTimestamp && dataQuality && dataQuality !== "INDISPONIVEL" ? { ...quote, marketTimestamp: markTimestamp, dataQuality } : null;

  const portfolio = computePortfolio({ transactions, cashLedger, marks: usableQuote ? { [PLAN_SYMBOL]: usableQuote.price } : {} });

  const holdings = portfolio.holdings.map((holding): HoldingDto => {
    const valuation = holding.valuation;
    const marked = valuation && holding.symbol === PLAN_SYMBOL ? usableQuote : null;
    return {
      symbol: holding.symbol,
      quantity: holding.quantity,
      actualTotalCost: holding.actualTotalCost,
      averageCost: holding.averageCost,
      mark:
        valuation && marked
          ? {
              quoteId: marked.id,
              price: valuation.markPrice,
              marketTimestamp: marked.marketTimestamp.toISOString(),
              receivedAt: marked.receivedAt.toISOString(),
              // Até 60 s no futuro é tolerado na entrada (ADR-0006 §7): a idade nunca fica negativa.
              quoteAgeSeconds: Math.max(0, Math.floor((now.getTime() - marked.marketTimestamp.getTime()) / 1000)),
              dataQuality: marked.dataQuality,
              isRealtimeVerified: false,
              source: marked.source,
            }
          : null,
      marketValue: valuation?.marketValue ?? null,
      grossPnl: valuation?.grossPnl ?? null,
      grossPnlPct: valuation?.grossPnlPct ?? null,
    };
  });

  return {
    holdings,
    cash: {
      unappliedBalance: portfolio.cash.unappliedBalance,
      budget: portfolio.cash.budget,
      reconciledAt: portfolio.cash.reconciledAt?.toISOString() ?? null,
    },
    // Gate de dados (DR-04/DR-10). Com cotação, o plano ainda não é avaliado: as faixas chegam no ticket 14.
    recommendation: usableQuote ? null : { label: "DADOS_INSUFICIENTES", explanation: NO_QUOTE_EXPLANATION, evaluatedAt: now.toISOString() },
    disclaimer: DECISION_SUPPORT_DISCLAIMER,
    servedAt: now.toISOString(),
  };
}
