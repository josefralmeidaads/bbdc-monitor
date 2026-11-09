# 05: Atlas Finance base

**What to build:** tokens claro/escuro (cor, espaço, raio, tipo, sombra, movimento, breakpoints) num preset Tailwind compartilhado; AppShell com bottom nav (< 1024 px) e sidebar (≥ 1024 px); componentes de estado; seletor de tema.

**Blocked by:** 01, 04

**Status:** ready-for-agent

- **Alias:** D-01 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-05-design-system](../EPIC-05-design-system.md)

**CA:**
- [ ] Todos os pares texto/fundo ≥ 4.5:1 (teste automatizado de contraste dos tokens).
- [ ] `prefers-reduced-motion` zera animações; foco visível em todos os controles.
- [ ] Fontes self-hosted (sem Google Fonts em runtime, se possível — CSP).
**Testes:** unit de contraste; E2E de navegação por teclado + axe.

## Comments
