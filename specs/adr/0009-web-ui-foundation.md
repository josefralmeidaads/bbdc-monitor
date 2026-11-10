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

**Atualização 10/11/2026 (decisões do investidor, seleção):** paleta dos dois temas no **estilo do Home Broker da XP** (grafite `#121212`/`#1b1b1b`/`#262626`, amarelo `#FFC709` em `--primary`, links/foco amarelos no escuro e âmbar escuro no claro, verde/vermelho vivos, tokens de candle `--chart-up`/`--chart-down`), com a **marca JFA** no lugar da XP (selo amarelo “JFA” + “BBDC Monitor”; nunca logo, nome ou fonte da XP). Tema padrão **Automático**: segue o aparelho; sem tema do aparelho, escuro das 18h às 6h (São Paulo). Contraste AA validado pelo `tokens.test.ts` sobre o arquivo real.

**Adendo 10/11/2026 (ticket 37, shadcn/ui + Radix):** componentes do `packages/ui` seguem o padrão **shadcn/ui** (cva + `cn()` + primitivos do pacote único **`radix-ui@1.8.1`**), com as cores Atlas/JFA. Regras:
- `tokens.css` continua a única fonte de cor; os nomes do shadcn (`background`, `card`, `muted`, `border`, `ring`…) são **apelidos** em `styles.css` para os mesmos tokens, nunca valor novo. `cn()` conhece a escala própria (o `tailwind-merge` padrão apagaria `text-note` ao lado de `text-ink-2`): token novo de cor, texto ou raio entra também em `cn.ts`.
- **CSP estrita (ADR-0012):** primitivo do Radix que injeta `<style>` (trava de rolagem do `react-remove-scroll`: `DropdownMenu` modal, `Dialog`, `Select`) é bloqueado no celular. Hoje: `DropdownMenu` sempre `modal={false}`; `Popover` é não-modal por padrão. **Sessão 9 (10/11, provado no build):** `Dialog`/`Select` do Radix não serão usados; o design system terá `Dialog` sobre `<dialog>` nativo (`showModal`, trava de rolagem por classe) e `NativeSelect`. Nonce por requisição no preview fica só como alternativa, se um dia for indispensável.
- Portais do Radix abrem dentro do `<main>` do `AppShell` (`portalContainer()`), para o conteúdo flutuante ficar num landmark (axe `region`) e herdar o tema.
- Telas montam só componentes do design system; Tailwind no app é layout (grid, espaçamento), não estilo de componente.

## Consequências
- Trocar de roteador depois afeta só `apps/web` (o pacote de UI fica isolado).
- O teste de contraste lê o `tokens.css` real: mudar uma cor sem passar em AA quebra `pnpm test`.
- `theme-boot.js` espelha `parseThemePreference`/`resolveTheme` (duplicação pequena e consciente; coberta pelo E2E de recarga).
- E2E depende do Chrome instalado; em CI será preciso instalar Chrome ou trocar o `channel` (ticket 26/28).

## Critérios de revisão
- Atualizar Node para ≥ 22.22 → reavaliar React Router 8.
- CI sem Chrome → decidir entre `npx playwright install chromium` (download com aprovação) ou imagem com Chrome.
