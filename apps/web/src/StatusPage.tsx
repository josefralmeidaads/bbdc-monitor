import { healthResponseSchema, type HealthResponse } from "@bbdc/contracts";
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

export function StatusPage() {
  const query = useQuery({ queryKey: ["health"], queryFn: fetchHealth, refetchInterval: 15_000 });

  return (
    <main className="page">
      <h1 className="brand">BBDC Monitor</h1>
      <section className="leaf" aria-labelledby="q-status" aria-busy={query.isPending}>
        <h2 className="q" id="q-status">O sistema está funcionando?</h2>
        {query.isPending && <p className="answer">Verificando…</p>}
        {query.isError && (
          <p className="answer" role="alert">
            A API não respondeu. Confira se o <code>pnpm dev</code> está rodando.
          </p>
        )}
        {query.data && <HealthDetails result={query.data} />}
      </section>
      <p className="note">Tela técnica do ticket 04. As telas do produto chegam a partir do ticket 06.</p>
    </main>
  );
}

function HealthDetails({ result }: { result: HealthFetchResult }) {
  const { body } = result;
  const db = body.checks.database;
  return (
    <>
      <p className="verdict">{body.status === "ok" ? "Sim" : "Parcialmente"}</p>
      <ul className="rows">
        <li>
          <span className="k">API</span>
          <span className="lead" />
          <span className="v">no ar · HTTP {result.httpStatus}</span>
        </li>
        <li>
          <span className="k">PostgreSQL</span>
          <span className="lead" />
          <span className="v">{db.status === "up" ? `conectado · ${db.latencyMs ?? "?"} ms` : "indisponível"}</span>
        </li>
        <li>
          <span className="k">Último sinal do worker</span>
          <span className="lead" />
          <span className="v">
            {db.status === "down" ? "não verificável (banco fora)" : formatDate(body.checks.worker.lastHeartbeatAt)}
          </span>
        </li>
        <li>
          <span className="k">Verificado em</span>
          <span className="lead" />
          <span className="v">{formatDate(body.checkedAt)}</span>
        </li>
      </ul>
      {db.message && (
        <p className="tarja preta" role="status">
          {db.message}
        </p>
      )}
    </>
  );
}
