import { PLAN_SYMBOL, type HoldingDto, type PortfolioResponse } from "@bbdc/contracts";
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardEyebrow,
  CardFooter,
  CardHeader,
  CardTitle,
  Delta,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  ErrorState,
  InfoTip,
  Page,
  Separator,
  Skeleton,
  StatItem,
  StatList,
} from "@bbdc/ui";
import { ArrowDownUp, ArrowLeft } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { AssetLogo, issuerName } from "../../AssetLogo.js";
import { directionOf, formatBrl, formatDateTime, formatPrice, formatSessionDayMonth, formatSignedBrlPct, saoPauloSessionDate } from "../../format.js";
import { ASSET_TABLE_ID, paths } from "../../navigation.js";
import { ConnectionLagNotice } from "../../live-status.js";
import { LABEL_TEXT, markPriceLabel, NoHoldingState, PLAN_NOT_EVALUATED, PORTFOLIO_KEY, portfolioTarja, QuoteProvenance, StaleQuoteNotice, usePortfolio } from "../portfolio.js";
import { HOLDING_SORT_LABEL, sortHoldings, type HoldingSort } from "./sort.js";

const DASH = "—";

/**
 * Tela Posição (ticket 36): a carteira de relance, no formato do cartão “Carteira” do app da corretora, com a marca JFA.
 * Mesma consulta da Início (`usePortfolio`, mesma chave do React Query): nenhum número é calculado aqui, só formatado.
 * Só componentes do design system (`@bbdc/ui`, padrão shadcn/ui + Radix); Tailwind aqui é só layout.
 */
export function PositionPage() {
  const query = usePortfolio();
  return (
    <Page
      title="Posição"
      tarja={portfolioTarja(query.data)}
      leading={
        <Button asChild variant="surface" size="icon">
          <Link to={paths.home} aria-label="Voltar ao Início">
            <ArrowLeft aria-hidden size={20} strokeWidth={2} />
          </Link>
        </Button>
      }
    >
      <ConnectionLagNotice queryKey={PORTFOLIO_KEY} />
      <div aria-busy={query.isPending}>
        {query.isPending && (
          <p className="m-0 py-4 text-answer">
            <span className="sr-only">Carregando a posição…</span>
            <Skeleton chars={14} />
          </p>
        )}
        {query.isError && (
          <div className="py-4">
            <ErrorState
              title="A posição não carregou."
              action={
                <Button onClick={() => void query.refetch()} disabled={query.isFetching}>
                  {query.isFetching ? "Tentando…" : "Tentar de novo"}
                </Button>
              }
            >
              Nenhum número é mostrado sem resposta da API. Confira se o <code>pnpm dev</code> está rodando.
            </ErrorState>
          </div>
        )}
        {query.data && <PositionBody portfolio={query.data} />}
      </div>
    </Page>
  );
}

function PositionBody({ portfolio }: { portfolio: PortfolioResponse }) {
  // Um ativo no plano hoje (DR-02): o resumo é o dele. Com mais ativos, o total virá somado pela API (domínio), nunca aqui.
  const holding = portfolio.holdings.find((h) => h.symbol === PLAN_SYMBOL);
  if (!holding) {
    return (
      <div className="py-4">
        <NoHoldingState />
      </div>
    );
  }
  return (
    // Ordem pedida pelo investidor (10/11/2026): planejamento (Conselheiro) → Total em Bolsa e resultados → Meus ativos.
    // ≥ 1280 px: Conselheiro e resumo à esquerda (nessa ordem), cartões em grade à direita.
    <div className="grid gap-x-10 gap-y-6 pt-2 xl:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] xl:items-start">
      <div className="xl:col-start-1 xl:row-start-1">
        <AdvisorCard portfolio={portfolio} />
      </div>
      <div className="xl:col-start-1 xl:row-start-2">
        <Summary holding={holding} servedAt={portfolio.servedAt} />
      </div>
      <div className="xl:col-start-2 xl:row-span-2 xl:row-start-1">
        <Holdings holdings={portfolio.holdings} />
      </div>
    </div>
  );
}

function Summary({ holding, servedAt }: { holding: HoldingDto; servedAt: string }) {
  const { mark, day } = holding;
  const stale = mark?.dataQuality === "DESATUALIZADO";
  // Cotação de outro pregão (fim de semana, MT5 fechado): o resultado é daquele pregão, e o rótulo diz qual.
  const dayLabel = day && day.sessionDate !== saoPauloSessionDate(servedAt) ? `Resultado do pregão de ${formatSessionDayMonth(day.sessionDate)}` : "Resultado do dia";

  return (
    <section aria-labelledby="resumo-titulo">
      <h2 id="resumo-titulo" className="m-0 flex items-center gap-1 text-detail font-normal text-ink-2">
        Total em Bolsa de Valores
        <InfoTip label="Como o total é calculado">
          Valor de mercado da posição: {holding.quantity} {holding.symbol} × {mark ? formatBrl(mark.price) : "preço atual"} (lote padrão). O saldo não
          aplicado fica fora, como na corretora.
        </InfoTip>
      </h2>
      <StaleQuoteNotice mark={mark} className="mt-1 mb-0" />
      <p data-testid="position-total" className="type-figure mt-1 mb-2">
        {holding.marketValue ? formatBrl(holding.marketValue) : DASH}
      </p>

      <StatList className="gap-1 text-detail">
        <StatItem layout="value-first" label="Resultado não realizado" valueTestId="position-result">
          {holding.grossPnl && holding.grossPnlPct ? (
            <Delta direction={directionOf(holding.grossPnl)} stale={stale}>{formatSignedBrlPct(holding.grossPnl, holding.grossPnlPct)}</Delta>
          ) : (
            DASH
          )}
        </StatItem>
        <StatItem
          layout="value-first"
          label={dayLabel}
          valueTestId="position-day"
          info={
            day ? (
              <InfoTip label="Como o resultado do dia é calculado">
                Valor agora das suas {day.quantity} ações − valor na abertura (as que você já tinha × fechamento do pregão anterior) − o que
                pagou nas compras de hoje + o que recebeu nas vendas de hoje. Sem operação no dia, é ações × (preço − fechamento anterior).
                Referência do dia: {formatBrl(day.reference)}. O percentual é sobre o capital do dia; a corretora pode usar outra base.
              </InfoTip>
            ) : (
              mark && (
                <InfoTip label="Por que o resultado do dia não aparece">
                  Falta o fechamento do pregão anterior gravado pelo MT5. Nenhum valor é estimado.
                </InfoTip>
              )
            )
          }
        >
          {day ? (
            <Delta direction={directionOf(day.dayResult)} stale={stale}>{formatSignedBrlPct(day.dayResult, day.dayPct)}</Delta>
          ) : (
            <span className="font-normal text-ink-3">{mark ? "não calculado" : DASH}</span>
          )}
        </StatItem>
      </StatList>

      <p data-testid="position-provenance" className="mt-2 mb-0 text-note text-ink-3">
        {mark ? (
          <QuoteProvenance mark={mark} lead={`${holding.symbol} a ${formatPrice(mark.price)} · `} />
        ) : (
          `Sem cotação válida de ${holding.symbol}: nenhum valor é estimado.`
        )}
      </p>

      <Separator className="my-3" />
      <StatList>
        <StatItem label="Valor aplicado" valueTestId="position-cost">
          {formatBrl(holding.actualTotalCost)}
        </StatItem>
      </StatList>
    </section>
  );
}

/** Porta de entrada do Conselheiro: só o que o servidor avaliou, com hora. Sem avaliação, não há recomendação. */
function AdvisorCard({ portfolio }: { portfolio: PortfolioResponse }) {
  const { recommendation } = portfolio;
  return (
    <Card asChild>
      <section aria-labelledby="conselheiro-titulo">
        <CardEyebrow id="conselheiro-titulo">Conselheiro JFA</CardEyebrow>
        {recommendation ? (
          <>
            <p className="mt-1 mb-1 text-answer font-bold">{LABEL_TEXT[recommendation.label]}</p>
            <p className="m-0 text-detail">{recommendation.explanation}</p>
            <p className="mt-2 mb-0 text-note text-ink-3">Avaliado em {formatDateTime(recommendation.evaluatedAt)} pelo servidor.</p>
          </>
        ) : (
          <>
            <p className="mt-1 mb-1 text-answer font-bold">Plano ainda não avaliado</p>
            <p className="m-0 text-detail">{PLAN_NOT_EVALUATED}</p>
          </>
        )}
        <p className="mt-2 mb-0 text-note text-ink-3">
          {portfolio.disclaimer}{" "}
          <Link to={paths.plan} className="underline">
            Ver o plano
          </Link>
        </p>
      </section>
    </Card>
  );
}

function Holdings({ holdings }: { holdings: readonly HoldingDto[] }) {
  const [sort, setSort] = useState<HoldingSort>("position");
  const sorted = sortHoldings(holdings, sort);
  return (
    <section aria-labelledby="ativos-titulo">
      <div className="mb-3 flex items-center justify-between gap-4">
        <h2 id="ativos-titulo" className="m-0 text-answer font-bold">
          Meus ativos ({holdings.length})
        </h2>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="compact" className="-mr-2 px-2 text-body">
              Ordenar
              <span className="sr-only">: {HOLDING_SORT_LABEL[sort]}</span>
              <ArrowDownUp aria-hidden size={18} strokeWidth={2} className="text-link" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>Ordenar por</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={sort} onValueChange={(value) => setSort(value as HoldingSort)}>
              {(Object.keys(HOLDING_SORT_LABEL) as HoldingSort[]).map((key) => (
                <DropdownMenuRadioItem key={key} value={key}>
                  {HOLDING_SORT_LABEL[key]}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <ul className="m-0 grid list-none gap-3 p-0 md:grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))]">
        {sorted.map((holding) => (
          <li key={holding.symbol}>
            <HoldingCard holding={holding} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function HoldingCard({ holding }: { holding: HoldingDto }) {
  const { mark } = holding;
  const titleId = `ativo-${holding.symbol}`;
  const issuer = issuerName(holding.symbol);
  return (
    <Card asChild>
      <article aria-labelledby={titleId}>
        <CardHeader>
          <AssetLogo symbol={holding.symbol} size={40} />
          <div className="min-w-0">
            <CardTitle id={titleId}>{holding.symbol}</CardTitle>
            {issuer && <CardDescription>{issuer}</CardDescription>}
          </div>
        </CardHeader>
        <CardContent>
          <StatList>
            <StatItem label="Quantidade">{String(holding.quantity)}</StatItem>
            <StatItem label="Preço médio">{holding.averageCost ? formatBrl(holding.averageCost) : DASH}</StatItem>
            <StatItem label={markPriceLabel(mark)}>{mark ? formatBrl(mark.price) : "NÃO INFORMADO"}</StatItem>
            <StatItem label="Posição">{holding.marketValue ? formatBrl(holding.marketValue) : DASH}</StatItem>
            <StatItem label="Resultado não realizado">
              {holding.grossPnl && holding.grossPnlPct ? (
                <Delta direction={directionOf(holding.grossPnl)} stale={mark?.dataQuality === "DESATUALIZADO"}>
                  {formatSignedBrlPct(holding.grossPnl, holding.grossPnlPct)}
                </Delta>
              ) : (
                DASH
              )}
            </StatItem>
          </StatList>
        </CardContent>
        {/* Sem “Negociar”: o app nunca envia ordem (CLAUDE.md, ADR-0010). Os dois botões levam à tela do ativo. */}
        <CardFooter>
          <Button asChild variant="soft" size="compact">
            <Link to={`${paths.asset}#${ASSET_TABLE_ID}`} aria-label={`Detalhes: ${holding.symbol}`}>
              Detalhes
            </Link>
          </Button>
          <Button asChild variant="primary" size="compact">
            <Link to={paths.asset} aria-label={`Ver no gráfico: ${holding.symbol}`}>
              Ver no gráfico
            </Link>
          </Button>
        </CardFooter>
      </article>
    </Card>
  );
}
