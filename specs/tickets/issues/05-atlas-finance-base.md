# 05: Atlas Finance base

**What to build:** tokens claro/escuro (cor, espaço, raio, tipo, sombra, movimento, breakpoints) num preset Tailwind compartilhado; AppShell com bottom nav (< 1024 px) e sidebar (≥ 1024 px); componentes de estado; seletor de tema.

**Blocked by:** 01, 04

**Status:** done

- **Alias:** D-01 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-05-design-system](../EPIC-05-design-system.md)

**CA:**
- [x] Todos os pares texto/fundo ≥ 4.5:1 (teste automatizado de contraste dos tokens).
- [x] `prefers-reduced-motion` zera animações; foco visível em todos os controles.
- [x] Fontes self-hosted (sem Google Fonts em runtime, se possível — CSP).
**Testes:** unit de contraste; E2E de navegação por teclado + axe.

## Comments
- 09/11/2026: **concluído.** Decisões do investidor (seleção): React Router 7, E2E com Playwright + Chrome local, impeccable autorizado (launcher com `IMPECCABLE_NO_TELEMETRY=1`) combinado com ui-ux-pro-max — registradas no [ADR-0009](../../adr/0009-web-ui-foundation.md).
  - **Entregue:** `packages/ui` (tokens claro/escuro em `tokens.css`; preset Tailwind 4 com cor, raio, tipo, sombra, movimento e breakpoints; Archivo autohospedada; `AppShell` com barra inferior < 1024 px e sidebar ≥ 1024 px; `Page`/`Section`/`Fact`; `Tarja`, `EmptyState`, `ErrorState`, `OfflineBanner`, `Skeleton`, `Button`, `ThemeSelector`). `apps/web` com 7 rotas (Início com o status técnico; demais provisórias que dizem o que vem e em qual ticket), script de tema antes da pintura compatível com CSP, foco vai ao conteúdo na troca de tela.
  - **TDD:** `theme` e `nav` vistos vermelhos antes de implementar; `contrast.ts` escrito antes do teste → mutação deliberada (expoente 2,4→2,2) detectada. Valores esperados de referência independente (WCAG/WebAIM: `#767676`/branco 4,54; `#777777` 4,48).
  - **Saídas reais:** `pnpm test` 70/70 · `pnpm test:integration` 5/5 · `pnpm test:e2e` 67 passaram, 1 pulado por desenho ("Mais" só existe no celular) — teclado e foco visível, skip link, axe WCAG 2.2 AA nas 7 telas × 2 temas × desktop/celular + estado de erro, movimento reduzido (0 s), sem rolagem horizontal nas 10 larguras do RNF-05, fronteira 1023/1024 · `pnpm typecheck` 8/8 · `pnpm lint` 0 · `pnpm build` ok (JS 394 kB / 123 kB gzip; CSS 17 kB; fontes woff2 locais; nenhuma referência a `fonts.googleapis`) · `pnpm audit --prod` 0.
  - **impeccable:** `context`, `extract` (fluxo do ticket), crítica visual por capturas (corrigidos: título do vazio competindo com a pergunta da bula, linhas de bula esticadas no desktop, seletor de tema quebrando a 390 px, data quebrando a 320 px, `<span>` inválido dentro de `<dl>`), checklist de `audit`/`harden`, `detect` → 0 achados. Não aplicáveis a esta base (o brief pede calma): `bolder`, `overdrive`, `delight`, `colorize`, `animate`. Evidência: [05-atlas-finance](../../evidence/05-atlas-finance/README.md).
  - **code-review** (Standards + Spec em paralelo): corrigidos — DESIGN.md alinhado ao código (tarjas do tema claro, foco/seleção, fonte, espaço, movimento, estados); veredito e tarja deixaram de ser usados para saúde técnica; ícone de erro sem cor de estado; `process.env` removido do Playwright; `APP_NAME` único; `MorePage` deriva da navegação; removidos `topbarEnd`, `Skeleton.className` e exports sem consumidor; `format.ts` separado; token `radius-pill`; RNF-05 com todas as larguras; GLOSSARY e spec 070 atualizados. Mantidos por decisão: `theme-boot.js` espelha a lógica de tema (CSP; coberto por E2E); `OfflineBanner` tracejado (vem do protótipo, fonte da verdade); pesos 450/550/650 (os do protótipo).
