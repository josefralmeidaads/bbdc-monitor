# specs/ — índice, status e rastreabilidade

**Fase atual:** 2 — Monorepo funcional (gate da Fase 1 aprovado em 09/11/2026).

## Documentos
| Arquivo | Conteúdo | Status |
|---|---|---|
| [000-product-brief](000-product-brief.md) | Objetivo, fonte de verdade, escopo | Rascunho |
| [010-functional-requirements](010-functional-requirements.md) | RF-01..16 com critérios de aceite | Rascunho |
| [015-risk-register](015-risk-register.md) | RK-01..14 | Rascunho |
| [020-non-functional-requirements](020-non-functional-requirements.md) | RNF-01..13 | Rascunho |
| [030-domain-and-financial-rules](030-domain-and-financial-rules.md) | DR-01..19, cenários conferidos | Rascunho |
| [040-data-sources-and-freshness](040-data-sources-and-freshness.md) | Pipeline, calendário, estados de frescor | Rascunho |
| [050-api-contracts](050-api-contracts.md) | Endpoints e exemplos JSON | Rascunho |
| [060-pwa-push-and-audio](060-pwa-push-and-audio.md) | PWA, push, áudio | Rascunho |
| [070-design-system-and-accessibility](070-design-system-and-accessibility.md) | Atlas Finance, tokens, a11y | Rascunho |
| [080-security-privacy-and-threat-model](080-security-privacy-and-threat-model.md) | STRIDE, headers, LGPD | Rascunho |
| [090-test-strategy-and-e2e-evidence](090-test-strategy-and-e2e-evidence.md) | TDD, seams, fixtures, evidência | Rascunho (seams a confirmar) |
| [100-deployment-and-operations](100-deployment-and-operations.md) | Dev local, CI, operação | Rascunho |
| [research/xp-quote-latency-investigation](research/xp-quote-latency-investigation.md) | Investigação XP Bolsa × Carteira | Concluída (pesquisa documental) |
| [adr/](adr/README.md) | ADR-0001..0006 | Ver índice |
| [tickets/](tickets/README.md) | Backlog 01–33 | Proposta aguardando aprovação |
| [handoffs/](handoffs/README.md) | Passagens de sessão | — |
| [evidence/](evidence/README.md) | Evidências sanitizadas | Vazio |

Síntese da skill `to-spec`: [`docs/spec.md`](../docs/spec.md). Glossário: [`GLOSSARY.md`](../GLOSSARY.md).

## Matriz requisito → ticket → teste → evidência

| Requisito | Ticket(s) | Teste principal | Evidência |
|---|---|---|---|
| RF-01 / critérios finais 2–3 | 06 ✅ | domínio DR-19 + integração `GET /portfolio` + E2E Visão geral | [06-carteira](evidence/06-carteira/README.md) |
| RF-02 | 14 | `evaluatePlan` + E2E “Entender motivo” | — |
| RF-03 | 13, 36 ✅ (dia em `GET /portfolio`) | domínio DR-07 + integração `GET /portfolio` (`day`) + E2E Posição | [36-tela-posicao](evidence/36-tela-posicao/README.md) |
| RF-04 | 13 | domínio DR-19 | — |
| RF-05 | 43 (leilão somado + etiqueta XP), 17 ✅, 35 ✅ (BBDC3F), 36 ✅ (tela Posição), 37 (shadcn/Radix, fase 1 ✅) | E2E por viewport + axe (legenda e tabela abertas) + integração `GET /bars` | [17-tela-do-ativo](evidence/17-tela-do-ativo/README.md) |
| RF-06 | 14, 15, 16 | dedup/histerese + integração concorrente | — |
| RF-07 | 11 ✅ (11/11/2026; ajuste de caixa manual pendente de decisão) | domínio `ledger.test.ts` (custo médio, venda, proventos, eventos, estorno, totais) + integração `transactions.integration.test.ts` (201/400/409/422, idempotência, rollback, CSRF) + E2E `history.spec.ts` e `csp.spec.ts` | — |
| RF-08 / critério final 4 | 07, 34 (MT5; 09 brapi cancelado em 10/11) | `classifyFreshness` (casos 090 §3) + `Mt5Provider` + ponte (`test_bridge.py`) | [R-03](research/2026-11-09-r03-brapi-poc.md) |
| RF-09 | 03, 24 | dedup de notícia + allowlist | — |
| RF-10 / critério final 6 | 21, 22, 30 | integração push fake + checklist manual | — |
| RF-11 | 23 | E2E consentimento | — |
| RF-12 | 05 ✅ (tema), 29 (backup/restauração ✅ 11/11; exportação/exclusão pendentes) | E2E configurações + integração `backup-restore` (Docker real) | [05-atlas-finance](evidence/05-atlas-finance/README.md) |
| RF-13 | 12 | integração cash_ledger | — |
| RF-14 / critério final 9 | 19 ✅, 32, 38 ✅ (E2E sob CSP estrita) | integração 401/403/429 + E2E de login e CSP ([ADR-0012](adr/0012-login-and-session.md)) | — |
| RF-15 | 25 | E2E experimento | — |
| RF-16 | 20 | E2E offline | — |
| Critério final 1 | 04 ✅ | onboarding + `pnpm dev` ponta a ponta | [04-skeleton](evidence/04-skeleton/README.md) |
| Critério final 5 | 15 | dedup + idempotência | — |
| Critério final 7 | 01, 05 ✅ (shell), 17 | Playwright 320–1920 + axe | [05-atlas-finance](evidence/05-atlas-finance/README.md) |
| Critério final 8 | 04 (local ✅), 26, 28 | lint/typecheck/unit/integration/build/audit locais | [04-skeleton](evidence/04-skeleton/README.md) |
| Critério final 10 | 32 + docs | revisão de docs | — |
| Briefing §11 | 02, 09, 25, 27 | relatórios de pesquisa | — |

A coluna “Evidência” é preenchida com links para `evidence/` conforme cada ticket for concluído.
