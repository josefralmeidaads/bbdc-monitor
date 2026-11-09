import { healthResponseSchema, type HealthResponse } from "@bbdc/contracts";
import { Button, EmptyState, ErrorState, Fact, FactList, Page, Section, Skeleton, Tarja } from "@bbdc/ui";
import { useQuery } from "@tanstack/react-query";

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

// RNF-02: dd/MM/yyyy HH:mm no fuso de São Paulo.
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Sao_Paulo",
});
const formatDate = (iso: string | null): string => (iso ? dateTime.format(new Date(iso)).replace(", ", " ") : "nenhum registro ainda");

export function HomePage() {
  const query = useQuery({ queryKey: ["health"], queryFn: fetchHealth, refetchInterval: 15_000 });

  return (
    <Page title="Início">
      <Section id="carteira" question="O que o plano diz hoje?">
        <EmptyState title="Ainda sem carteira">
          A posição de 40 BBDC3, o custo efetivo e o rótulo do plano aparecem aqui assim que a carteira for ligada
          (ticket 06). Até lá, nenhum número é mostrado para não parecer dado real.
        </EmptyState>
      </Section>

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
      <p className="type-verdict mt-0 mb-3">{body.status === "ok" ? "Sim" : "Parcialmente"}</p>
      <FactList>
        <Fact label="API">no ar · HTTP {result.httpStatus}</Fact>
        <Fact label="PostgreSQL">{db.status === "up" ? `conectado · ${db.latencyMs ?? "?"} ms` : "indisponível"}</Fact>
        <Fact label="Último sinal do worker">
          {db.status === "down" ? "não verificável (banco fora)" : formatDate(body.checks.worker.lastHeartbeatAt)}
        </Fact>
        <Fact label="Verificado em">{formatDate(body.checkedAt)}</Fact>
      </FactList>
      {db.message && (
        <div className="mt-4">
          <Tarja tone="preta" title="Banco de dados indisponível">
            {db.message}
          </Tarja>
        </div>
      )}
    </>
  );
}
