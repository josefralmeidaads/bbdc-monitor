# EPIC-05 — Design system Atlas Finance

Objetivo: UI calma, legível e acessível em 320–1920 px. Requisitos: RNF-03..05; spec 070; critério final 7.

## 01 · Wireframes responsivos + protótipo estático (D-02) — P0 · 5 pts
**Entrega:** wireframes das 6 telas (Visão geral, Ativo, Plano e alertas, Notícias, Histórico, Configurações) em 360, 768, 1280 e 1920 px, com todos os estados (carregando, vazio, erro, offline, atrasado, desatualizado, indisponível, mercado fechado) e um protótipo estático navegável com dados da fixture XP.
**Bloqueado por:** nenhum (pode começar já).
**CA:**
- [ ] Régua do Plano desenhada e legível sem cor.
- [ ] Revisão com `impeccable` (critique/audit) e checklist do `ui-ux-pro-max`.
- [ ] **Gate da Fase 1:** aprovação explícita do investidor.

## 05 · Atlas Finance base (D-01) — P0 · 5 pts
**Entrega:** tokens claro/escuro (cor, espaço, raio, tipo, sombra, movimento, breakpoints) num preset Tailwind compartilhado; AppShell com bottom nav (< 1024 px) e sidebar (≥ 1024 px); componentes de estado; seletor de tema.
**Bloqueado por:** 01, 04.
**CA:**
- [ ] Todos os pares texto/fundo ≥ 4.5:1 (teste automatizado de contraste dos tokens).
- [ ] `prefers-reduced-motion` zera animações; foco visível em todos os controles.
- [ ] Fontes self-hosted (sem Google Fonts em runtime, se possível — CSP).
**Testes:** unit de contraste; E2E de navegação por teclado + axe.

## 37 · Fundação shadcn/ui + Radix (D-03) — P1 · 5 pts
**Entrega:** `cn()`, cva, primitivos do Radix e apelidos do shadcn sobre os tokens Atlas/JFA; Button/Badge migrados; Card, Popover, InfoTip, DropdownMenu, StatList, Separator. Estado e CA no arquivo do ticket: [37](issues/37-fundacao-shadcn-radix.md).
