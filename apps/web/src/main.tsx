// 1º import: CSP estrita do celular — Zod sem o teste de `eval` antes de qualquer schema ser criado (11/11/2026).
import "@bbdc/contracts/strict-csp";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App.js";
import { handleUnauthorized, UnauthorizedError } from "./auth.js";
import "./styles.css";

// 401 em qualquer busca ou ação ⇒ volta ao login (ticket 19); 401 nunca é repetido.
const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: (error) => handleUnauthorized(queryClient, error) }),
  mutationCache: new MutationCache({ onError: (error) => handleUnauthorized(queryClient, error) }),
  defaultOptions: { queries: { refetchOnWindowFocus: true, retry: (failures, error) => !(error instanceof UnauthorizedError) && failures < 1 } },
});

const root = document.getElementById("root");
if (!root) throw new Error("Elemento #root não encontrado.");

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
