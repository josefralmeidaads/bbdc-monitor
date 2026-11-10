import { problemSchema, sessionResponseSchema, type SessionResponse } from "@bbdc/contracts";
import { APP_NAME, BrandSeal, Button, ErrorState, Page } from "@bbdc/ui";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useId, useState, type FormEvent, type ReactNode } from "react";

/** A API respondeu 401: a sessão acabou (ou nunca existiu) e o portão volta para o login. */
export class UnauthorizedError extends Error {
  constructor() {
    super("Sessão necessária.");
    this.name = "UnauthorizedError";
  }
}

export const SESSION_KEY = ["session"] as const;
/** Token CSRF da sessão atual, mandado em toda mutação (ticket 19). Nunca vai para o `localStorage`. */
let csrfToken: string | null = null;

/**
 * `fetch` da API protegida: o cookie da sessão vai sozinho (mesma origem, `HttpOnly`); mutações levam o CSRF;
 * 401 vira `UnauthorizedError` para o portão mostrar o login.
 */
export async function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json");
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" && csrfToken) headers.set("x-csrf-token", csrfToken);
  const response = await fetch(url, { ...init, headers, credentials: "same-origin" });
  if (response.status === 401) throw new UnauthorizedError();
  return response;
}

async function fetchSession(signal: AbortSignal): Promise<SessionResponse | null> {
  try {
    const response = await apiFetch("/api/v1/auth/session", { signal });
    if (!response.ok) throw new Error(`GET /auth/session respondeu ${response.status}`);
    const session = sessionResponseSchema.parse(await response.json());
    csrfToken = session.csrfToken;
    return session;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      csrfToken = null;
      return null;
    }
    throw error;
  }
}

/** Qualquer 401 no meio do uso (sessão expirou, outra aba saiu) leva de volta ao login e esquece os dados. */
export function handleUnauthorized(queryClient: QueryClient, error: unknown): void {
  if (!(error instanceof UnauthorizedError)) return;
  csrfToken = null;
  queryClient.setQueryData(SESSION_KEY, null);
}

function useSession() {
  return useQuery({ queryKey: SESSION_KEY, queryFn: ({ signal }) => fetchSession(signal), retry: false, staleTime: 5 * 60_000 });
}

function LoginPage() {
  const queryClient = useQueryClient();
  const passwordId = useId();
  const hintId = useId();
  const [password, setPassword] = useState("");
  const login = useMutation({
    mutationFn: async (value: string): Promise<SessionResponse> => {
      const response = await fetch("/api/v1/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify({ password: value }),
        credentials: "same-origin",
      });
      if (!response.ok) {
        const problem = problemSchema.safeParse(await response.json().catch(() => null));
        throw new Error(problem.success ? problem.data.detail : "Não foi possível entrar. Tente de novo.");
      }
      return sessionResponseSchema.parse(await response.json());
    },
    onSuccess: (session) => {
      csrfToken = session.csrfToken;
      setPassword("");
      queryClient.setQueryData(SESSION_KEY, session);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (password) login.mutate(password);
  };

  return (
    <main id="conteudo" tabIndex={-1} className="gutter-x min-h-dvh bg-ground py-12 outline-none">
      <div className="mx-auto max-w-sm">
        <span className="flex items-center gap-2">
          <BrandSeal />
          <span className="type-brand">{APP_NAME}</span>
        </span>
        <Page title="Entrar">
          <form onSubmit={submit} className="mt-4 grid gap-4" noValidate>
            <div className="grid gap-1.5">
              <label htmlFor={passwordId} className="font-semibold text-ink">
                Senha do BBDC Monitor
              </label>
              <input
                id={passwordId}
                type="password"
                name="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={hintId}
                aria-invalid={login.isError || undefined}
                className="min-h-11 rounded-sm border border-rule-strong bg-sheet px-3 text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              />
              <p id={hintId} className="m-0 text-note text-ink-3">
                É a senha que você definiu no PC com <code>pnpm auth:senha</code>. <strong className="text-ink-2">Nunca a senha da XP.</strong>
              </p>
            </div>
            {login.isError && (
              <ErrorState title="Não foi possível entrar.">{login.error.message}</ErrorState>
            )}
            <Button variant="primary" type="submit" disabled={login.isPending || !password}>
              {login.isPending ? "Entrando…" : "Entrar"}
            </Button>
            <p className="m-0 text-note text-ink-3">Esqueceu a senha? No PC, rode <code>pnpm auth:senha</code> e defina outra.</p>
          </form>
        </Page>
      </div>
    </main>
  );
}

/** Portão do app (ticket 19): sem sessão, só a tela de login; nenhum dado da carteira é pedido antes. */
export function AuthGate({ children }: { children: ReactNode }) {
  const session = useSession();
  if (session.isPending) {
    return (
      <p aria-busy="true" className="gutter-x py-12 text-ink-3">
        Conferindo o acesso…
      </p>
    );
  }
  if (session.isError) {
    return (
      <main className="gutter-x mx-auto max-w-xl py-12">
        <ErrorState
          title="Não foi possível conferir o acesso."
          action={
            <Button onClick={() => void session.refetch()} disabled={session.isFetching}>
              {session.isFetching ? "Tentando…" : "Tentar de novo"}
            </Button>
          }
        >
          A API não respondeu. Confira se o <code>pnpm dev</code> está rodando.
        </ErrorState>
      </main>
    );
  }
  if (!session.data) return <LoginPage />;
  return children;
}

/** “Sair deste aparelho”: encerra a sessão no servidor e apaga da memória tudo o que foi carregado. */
export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const response = await apiFetch("/api/v1/auth/logout", { method: "POST" });
      if (!response.ok && response.status !== 401) throw new Error(`POST /auth/logout respondeu ${response.status}`);
    },
    onSettled: () => {
      csrfToken = null;
      queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== SESSION_KEY[0] });
      queryClient.setQueryData(SESSION_KEY, null);
    },
  });
}
