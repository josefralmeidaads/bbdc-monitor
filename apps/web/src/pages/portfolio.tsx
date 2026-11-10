import { PLAN_SYMBOL, portfolioResponseSchema, type DataQualityDto, type HoldingDto, type PortfolioResponse, type QuoteSourceDto, type RecommendationLabel } from "@bbdc/contracts";
import { apiFetch } from "../auth.js";
import { Button, Delta, EmptyState, ErrorState, Fact, FactList, Seal, Section, Skeleton, Tarja } from "@bbdc/ui";
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { directionOf, formatAge, formatBrl, formatDateTime, formatDateTimeSeconds, formatSignedBrlPct } from "../format.js";

async function fetchPortfolio(signal: AbortSignal): Promise<PortfolioResponse> {
  const response = await apiFetch("/api/v1/portfolio", { signal });
  if (!response.ok) throw new Error(`GET /portfolio respondeu ${response.status}`);
  return portfolioResponseSchema.parse(await response.json());
}

/** `select` recorta o que a tela usa: o React Query só re-renderiza quando o recorte muda. */
export function usePortfolio<T = PortfolioResponse>(select?: (portfolio: PortfolioResponse) => T): UseQueryResult<T> {
  // 2 s (decisão do investidor em 10/11/2026, antes 5 s): com o MT5 ligado a cotação muda em segundos (ADR-0010); a API é local e a resposta é pequena.
  return useQuery({ queryKey: ["portfolio"], queryFn: ({ signal }) => fetchPortfolio(signal), refetchInterval: 2_000, select: select ?? ((p) => p as T) });
}

export const LABEL_TEXT: Record<RecommendationLabel, string> = {
  MANTER: "Manter",
  AVALIAR_COMPRA: "Avaliar compra",
  AVALIAR_VENDA: "Avaliar venda",
  REVISAR_RISCO: "Revisar risco",
  DADOS_INSUFICIENTES: "Dados insuficientes",
};

const SOURCE_TEXT: Record<QuoteSourceDto["name"], string> = {
  FAKE: "Fonte de teste",
  BRAPI: "brapi",
  B3_COTAHIST: "B3 · COTAHIST",
  MANUAL: "Manual",
  MT5: "MT5 · corretora",
};

/** Selo da fonte com o atraso **declarado** (nunca medido, nunca “ao vivo”). BRAPI fica só para snapshots antigos do banco, que nunca marcam a posição. */
export function sourceSeal(source: QuoteSourceDto): string {
  const name = SOURCE_TEXT[source.name];
  return source.declaredDelaySeconds ? `${name} · ~${Math.round(source.declaredDelaySeconds / 60)} min` : name;
}

/** O que o horário significa para cada fonte. */
export const TIMESTAMP_PREFIX: Record<QuoteSourceDto["name"], string> = {
  FAKE: "negócio de ",
  BRAPI: "horário informado pela brapi: ",
  B3_COTAHIST: "pregão de ",
  MANUAL: "informado por você: ",
  // MQL5: horário da última atualização de preços do tick, não necessariamente do negócio.
  MT5: "horário do tick: ",
};

export const QUALITY_TEXT: Record<DataQualityDto, string> = {
  AO_VIVO_VERIFICADO: "verificado",
  ATRASADO: "atrasado",
  ULTIMO_FECHAMENTO: "último fechamento",
  DESATUALIZADO: "desatualizado",
  INDISPONIVEL: "indisponível",
};

const DASH = "—";

type MarkDto = NonNullable<HoldingDto["mark"]>;

/**
 * Procedência do preço que marcou a posição (ADR-0006): selo da fonte, o que o horário significa, horário, idade e qualidade.
 * Mesma linha na Início e na Posição; `lead` entra entre o selo e o horário (ex.: "BBDC3 a 13,27 · ").
 */
export function QuoteProvenance({ mark, lead }: { mark: MarkDto; lead?: ReactNode }) {
  return (
    <>
      <Seal>{sourceSeal(mark.source)}</Seal> {lead}
      {TIMESTAMP_PREFIX[mark.source.name]}
      {mark.source.name === "MT5" ? formatDateTimeSeconds(mark.marketTimestamp) : formatDateTime(mark.marketTimestamp)} · {formatAge(mark.quoteAgeSeconds)} ·{" "}
      {QUALITY_TEXT[mark.dataQuality]}
    </>
  );
}

/** DR-04: desatualizado ainda marca a posição, mas sempre com aviso explícito (sem cor: texto basta). */
export function StaleQuoteNotice({ mark, className = "mt-0 mb-3" }: { mark: MarkDto | null; className?: string }) {
  if (mark?.dataQuality !== "DESATUALIZADO") return null;
  return <p className={`${className} max-w-[65ch] text-note font-bold`}>Cotação desatualizada: o valor e o lucro abaixo podem não refletir o mercado agora.</p>;
}

/** Sem posição lançada (antes do seed): mesmo texto na Início e na Posição. */
export function NoHoldingState() {
  return (
    <EmptyState title="Nenhuma posição lançada.">
      A compra de 40 BBDC3 aparece aqui depois do seed da carteira (<code>pnpm db:seed</code>).
    </EmptyState>
  );
}

/** Tarja do plano no topo do Início. Hoje só o gate de dados a emite (tarja preta). */
export function portfolioTarja(portfolio: PortfolioResponse | undefined) {
  const recommendation = portfolio?.recommendation;
  if (recommendation?.label !== "DADOS_INSUFICIENTES") return undefined;
  return (
    <Tarja tone="preta" title={LABEL_TEXT.DADOS_INSUFICIENTES}>
      {recommendation.explanation}
    </Tarja>
  );
}

export function PlanSection({ query }: { query: UseQueryResult<PortfolioResponse> }) {
  return (
    <Section id="plano" question="O que o plano diz hoje?" busy={query.isPending}>
      {query.isPending && (
        <p className="m-0 text-answer">
          <span className="sr-only">Carregando a carteira…</span>
          <Skeleton chars={18} />
        </p>
      )}
      {query.isError && (
        <ErrorState
          title="A carteira não carregou."
          action={
            <Button onClick={() => void query.refetch()} disabled={query.isFetching}>
              {query.isFetching ? "Tentando…" : "Tentar de novo"}
            </Button>
          }
        >
          Nenhum número é mostrado sem resposta da API. Confira se o <code>pnpm dev</code> está rodando.
        </ErrorState>
      )}
      {query.data && <PlanAnswer portfolio={query.data} />}
    </Section>
  );
}

function PlanAnswer({ portfolio }: { portfolio: PortfolioResponse }) {
  const { recommendation } = portfolio;
  return (
    <>
      {recommendation ? (
        <>
          <p className="type-verdict mt-0 mb-2">{LABEL_TEXT[recommendation.label]}</p>
          <p className="m-0 max-w-[65ch] text-answer">{recommendation.explanation}</p>
        </>
      ) : (
        <>
          <p className="m-0 mb-1 text-answer font-semibold">Plano ainda não avaliado.</p>
          <p className="m-0 max-w-[65ch] text-ink-2">
            As faixas do plano (risco, compra e venda) ainda não são conferidas pelo app, por isso nenhum rótulo aparece
            aqui. A posição e o caixa abaixo já são calculados pelo custo real.
          </p>
        </>
      )}
      <p className="mt-4 mb-0 text-note text-ink-3">{portfolio.disclaimer}</p>
    </>
  );
}

export function PositionSection({ portfolio }: { portfolio: PortfolioResponse }) {
  const holding = portfolio.holdings.find((h) => h.symbol === PLAN_SYMBOL);
  return (
    <Section id="posicao" question="Quanto vale a posição?">
      {holding ? <HoldingFacts holding={holding} /> : <NoHoldingState />}
    </Section>
  );
}

function HoldingFacts({ holding }: { holding: HoldingDto }) {
  const { mark } = holding;
  const price = mark ? formatBrl(mark.price) : DASH;
  return (
    <>
      <StaleQuoteNotice mark={mark} />
      {/* Mesmas linhas, nomes e ordem do cartão da XP (decisão 10/11/2026) para conferir item a item. */}
      <FactList>
        <Fact label="Quantidade">
          {String(holding.quantity)}
        </Fact>
        <Fact label="Preço médio" hint="custo total ÷ quantidade, com custos da compra">
          {holding.averageCost ? formatBrl(holding.averageCost) : DASH}
        </Fact>
        <Fact
          label="Preço atual"
          hint={
            mark ? (
              <QuoteProvenance mark={mark} />
            ) : (
              "nenhuma cotação válida"
            )
          }
        >
          {price}
        </Fact>
        <Fact label="Posição" hint={`${holding.quantity} ${holding.symbol} × ${price}`}>
          {holding.marketValue ? formatBrl(holding.marketValue) : DASH}
        </Fact>
        <Fact label="Resultado total" hint="lucro não realizado, desde a compra">
          {holding.grossPnl && holding.grossPnlPct ? (
            <Delta direction={directionOf(holding.grossPnl)}>
              {formatSignedBrlPct(holding.grossPnl, holding.grossPnlPct)}
            </Delta>
          ) : (
            DASH
          )}
        </Fact>
        <Fact label="Valor aplicado" hint="custo total efetivo da compra">
          {formatBrl(holding.actualTotalCost)}
        </Fact>
      </FactList>
      <p className="mt-3 mb-0 max-w-[65ch] text-note text-ink-3">
        Lucro não realizado é estimativa: só vira dinheiro se você vender. Custos de venda, impostos e proventos ficam
        fora deste cálculo.
      </p>
    </>
  );
}

export function CashSection({ portfolio }: { portfolio: PortfolioResponse }) {
  const { cash } = portfolio;
  return (
    <Section id="caixa" question="Quanto há em caixa?">
      <FactList>
        <Fact
          label="Saldo não aplicado"
          hint={cash.reconciledAt ? `reconciliado em ${formatDateTime(cash.reconciledAt)}` : "sem reconciliação registrada"}
        >
          {formatBrl(cash.unappliedBalance)}
        </Fact>
        <Fact label="Orçamento de referência">{cash.budget ? formatBrl(cash.budget) : "não informado"}</Fact>
      </FactList>
      <p className="mt-3 mb-0 max-w-[65ch] text-note text-ink-3">
        O caixa vem dos lançamentos, não da cotação: o lucro não realizado nunca entra aqui.
      </p>
    </Section>
  );
}
