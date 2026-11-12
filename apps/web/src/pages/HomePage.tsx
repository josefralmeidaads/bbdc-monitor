import { healthResponseSchema, type HealthResponse } from "@bbdc/contracts";
import { Button, ErrorState, Fact, FactList, Page, Section, Skeleton } from "@bbdc/ui";
import { useQuery } from "@tanstack/react-query";
import { formatDateTime } from "../format.js";
import { ConnectionLagNotice } from "../live-status.js";
import { CashSection, PlanSection, PORTFOLIO_KEY, PositionSection, portfolioTarja, usePortfolio } from "./portfolio.js";

interface HealthFetchResult {
  httpStatus: number;
  body: HealthResponse;
}

async function fetchHealth(): Promise<HealthFetchResult> {
  const response = await fetch("/api/v1/health", { headers: { accept: "application/json" } });
  // 503 também traz corpo válido (banco fora do ar); só falha se a API não responder ou mandar algo inesperado.
  const body = healthResponseSchema.parse(await response.json());
  return { httpStatus: response.status, body };
}

const formatHeartbeat = (iso: string | null): string => (iso ? formatDateTime(iso) : "nenhum registro ainda");

/** Estado do MT5 da corretora (ADR-0010, fonte padrão): conectado ou o motivo da queda. */
function formatRealtime(state: HealthResponse["checks"]["quotes"]["realtime"]): string {
  if (!state) return "sem leitura ainda (abra o MT5 e o pnpm dev no pregão)";
  if (state.status === "succeeded") return `conectado desde ${formatDateTime(state.at)}`;
  return `${state.message ?? "sem resposta"} (${formatDateTime(state.at)})`;
}

export function HomePage() {
  const query = useQuery({ queryKey: ["health"], queryFn: fetchHealth, refetchInterval: 15_000 });
  const portfolio = usePortfolio();

  return (
    <Page title="Início" tarja={portfolioTarja(portfolio.data)}>
      <ConnectionLagNotice queryKey={PORTFOLIO_KEY} />
      <PlanSection query={portfolio} />
      {portfolio.data && (
        <>
          <PositionSection portfolio={portfolio.data} />
          <CashSection portfolio={portfolio.data} />
        </>
      )}

      <Section id="status" question="O sistema está funcionando?" busy={query.isPending}>
        {query.isPending && (
          <p className="m-0 text-answer">
            <span className="sr-only">Verificando…</span>
            <Skeleton chars={14} />
          </p>
        )}
        {query.isError && (
          <ErrorState
            title="A API não respondeu."
            action={
              <Button onClick={() => void query.refetch()} disabled={query.isFetching}>
                {query.isFetching ? "Verificando…" : "Verificar de novo"}
              </Button>
            }
          >
            Confira se o <code>pnpm dev</code> está rodando e tente de novo.
          </ErrorState>
        )}
        {query.data && <HealthDetails result={query.data} />}
      </Section>
    </Page>
  );
}

function HealthDetails({ result }: { result: HealthFetchResult }) {
  const { body } = result;
  const db = body.checks.database;
  return (
    <>
      {/* Saúde técnica, não sinal do plano: nada de veredito nem tarja aqui (DESIGN.md reserva os dois ao plano). */}
      <p className="mt-0 mb-2 text-answer font-bold">{body.status === "ok" ? "Sim" : "Parcialmente"}</p>
      <FactList>
        <Fact label="API">no ar · HTTP {result.httpStatus}</Fact>
        <Fact label="PostgreSQL">{db.status === "up" ? `conectado · ${db.latencyMs ?? "?"} ms` : "indisponível"}</Fact>
        <Fact label="Último sinal do worker">
          {db.status === "down" ? "não verificável (banco fora)" : formatHeartbeat(body.checks.worker.lastHeartbeatAt)}
        </Fact>
        <Fact label="MetaTrader 5" wrap>
          {db.status === "down" ? "não verificável (banco fora)" : formatRealtime(body.checks.quotes.realtime)}
        </Fact>
        <Fact label="Verificado em">{formatDateTime(body.checkedAt)}</Fact>
      </FactList>
      {db.message && (
        <div className="mt-4">
          <ErrorState title="Banco de dados indisponível.">{db.message}</ErrorState>
        </div>
      )}
    </>
  );
}
