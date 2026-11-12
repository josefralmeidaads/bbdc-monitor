import { defineConfig } from "@playwright/test";
import base from "./playwright.config.js";

/**
 * Ticket 38 — `pnpm test:e2e:csp`: o BUILD com a CSP estrita do celular (ADR-0012), não o Vite de dev.
 * Build numa pasta própria (`apps/web/dist-csp`, para não disputar o `dist` que o `pnpm dev` serve ao celular na 4180)
 * e `vite preview` na 4181 (nunca 4180 nem 5173). Roda o roteiro de CSP (`csp/`, falha em qualquer violação) e a
 * suíte inteira (`tests/`) contra esse build. Rodar isolado, nunca em paralelo com `pnpm test:e2e`.
 */
const baseURL = "http://127.0.0.1:4181";
const web = "pnpm --filter @bbdc/web exec vite";

export default defineConfig({
  ...base,
  use: { ...base.use, baseURL },
  projects: (base.projects ?? []).flatMap((project) => [
    { ...project, name: `csp-${project.name}`, testDir: "./csp", use: { ...project.use, baseURL } },
    // A suíte mantém os nomes “desktop”/“mobile”: alguns testes decidem o layout esperado pelo nome do projeto.
    { ...project, testDir: "./tests", use: { ...project.use, baseURL } },
  ]),
  webServer: {
    command: `${web} build --configLoader runner --mode e2e --outDir dist-csp --emptyOutDir && ${web} preview --configLoader runner --outDir dist-csp --host 127.0.0.1 --port 4181 --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
