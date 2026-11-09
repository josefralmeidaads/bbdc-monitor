# ADR-0009 — Base do app web: roteador, design system em `packages/ui` e E2E com Chrome local

- **Status:** Aceito (ticket 05, 09/11/2026 — decisões do investidor por seleção)
- **Relacionados:** ADR-0001 (React), ADR-0008 (toolchain), DESIGN.md, spec 070, spec 090

## Contexto
- O ticket 05 pede AppShell com navegação real; nenhum roteador estava decidido. `react-router` 8 exige Node ≥ 22.22 e o projeto está em 22.13 (ADR-0008).
- O ticket pede E2E de teclado + axe; o harness completo (trace/HAR sanitizado) é o ticket 26. A máquina tem Google Chrome instalado.
- A spec 070 trazia uma tabela de tokens anterior ao protótipo (Lexend/Source Sans, acento azul). O DESIGN.md documenta o protótipo aprovado (Archivo, “bula à noite”) e declara o build como fonte da verdade.

## Opções
1. Roteador: React Router 7 · TanStack Router · adiar.
2. E2E agora com Playwright + Chrome local · adiar para o ticket 26.
3. Tokens: tabela da spec 070 · DESIGN.md/protótipo.

## Decisão
1. **React Router 7.18.4** (modo declarativo, sem geração de código). O pacote de UI não conhece o roteador: o `AppShell` recebe um `linkComponent` adaptador.
2. **Design system em `packages/ui`** (`@bbdc/ui`): `tokens.css` é a fonte de verdade das cores (dois temas; escuro padrão); `styles.css` é o **preset Tailwind 4** (`@theme`), que **remove a paleta padrão** do Tailwind para obrigar o uso dos tokens. Componentes usam classes Tailwind e o preset declara `@source` do próprio pacote.
3. **Tokens do DESIGN.md** (valores do protótipo); a tabela da spec 070 fica como histórico.
4. **Fonte Archivo autohospedada** via `@fontsource-variable/archivo` (eixos de peso e largura 62–125%); nada de Google Fonts em runtime (CSP).
5. **Tema**: preferência `dark | light | system` só no aparelho (`localStorage`, chave `bbdc.theme`); aplicada antes da primeira pintura por `public/theme-boot.js` (script clássico de `'self'`, compatível com CSP sem `unsafe-inline`).
6. **E2E**: pacote `e2e/` (`@bbdc/e2e`) com `@playwright/test` 1.64.1 e `@axe-core/playwright` 4.14.0, **`channel: "chrome"`** (nenhum navegador baixado), API mockada por `page.route`. `pnpm test:e2e` sobe só o web (Vite). O ticket 26 amplia viewports e evidência sanitizada.
7. Versões novas escolhidas com ≥ ~3 semanas de publicação quando possível (Tailwind 4.3.3, Lucide 1.60.0); todas exatas (`-E`).

## Consequências
- Trocar de roteador depois afeta só `apps/web` (o pacote de UI fica isolado).
- O teste de contraste lê o `tokens.css` real: mudar uma cor sem passar em AA quebra `pnpm test`.
- `theme-boot.js` espelha `parseThemePreference`/`resolveTheme` (duplicação pequena e consciente; coberta pelo E2E de recarga).
- E2E depende do Chrome instalado; em CI será preciso instalar Chrome ou trocar o `channel` (ticket 26/28).

## Critérios de revisão
- Atualizar Node para ≥ 22.22 → reavaliar React Router 8.
- CI sem Chrome → decidir entre `npx playwright install chromium` (download com aprovação) ou imagem com Chrome.
