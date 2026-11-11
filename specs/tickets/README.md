# Backlog — BBDC Monitor

- **Gerado por:** skill `to-tickets` (09/11/2026), a partir de [`docs/spec.md`](../../docs/spec.md) e `specs/`.
- **Status do backlog:** ✅ **Aprovado pelo investidor em 09/11/2026** e publicado: um arquivo por ticket em [`issues/`](issues/) (convenção em [`docs/agents/issue-tracker.md`](../../docs/agents/issue-tracker.md)). Os arquivos `EPIC-*.md` são o índice por épico; o estado de cada ticket vale no arquivo em `issues/`.
- **Fatias verticais:** cada ticket atravessa as camadas necessárias (schema → API → UI → testes) e é demonstrável sozinho. Os tickets de pesquisa/design (01–03) não têm código.

## Ordem e dependências (frontier = tickets sem bloqueio pendente)

| NN | Alias | Título | Épico | Prior. | Est. | Bloqueado por |
|---|---|---|---|---|---|---|
| 01 | D-02 | Wireframes responsivos + protótipo estático das 6 telas | 05 | P0 | 5 | — |
| 02 | R-01/R-06 | Verificar COTAHIST 06/11 (BBDC3 × BBDC3F), grade oficial B3 e horário de publicação | 07 | P0 | 2 | — |
| 03 | R-05 | Pesquisar fonte de notícias com uso permitido | 07 | P1 | 2 | — |
| 04 | F-01 | Esqueleto executável: `pnpm dev`, PostgreSQL/TypeORM, `/health` visível | 01 | P0 | 5 | Gate Fase 1 (01 aprovado) |
| 05 | D-01 | Atlas Finance base: tokens, AppShell responsivo, tema, estados | 05 | P0 | 5 | 01, 04 |
| 06 | P-01 | Carteira inicial ponta a ponta com cotação fake | 02 | P0 | 5 | 04, 05 |
| 07 | M-01 | Frescor da cotação + painel Transparência | 03 | P0 | 5 | 06 |
| 08 | M-04 | Calendário B3 e status do mercado | 03 | P0 | 3 | 02, 07 |
| 09 | M-03/R-03 | Coleta brapi pelo worker (PoC de semântica do timestamp) | 03 | P0 | 5 | 08 + aprovação de cadastro na brapi |
| 10 | M-07 | Fechamento oficial via COTAHIST | 03 | P0 | 5 | 02, 08 |
| 11 | P-04 | Lançamentos manuais, estorno, histórico e auditoria | 02 | P0 | 5 | 06 |
| 12 | P-06 | Reconciliação de saldo e orçamento | 02 | P1 | 2 | 11 |
| 13 | P-05 | Resultado do dia com base explicada + cenários | 02 | P1 | 3 | 07 |
| 14 | A-01 | Plano versionado + recomendação MANTER/DADOS_INSUFICIENTES + “Entender motivo” | 04 | P0 | 5 | 07, 11 |
| 15 | A-02 | Gatilhos por fechamento com dedup/histerese + histórico + silenciar | 04 | P0 | 5 | 10, 14 |
| 16 | A-03 | Edição do plano com confirmação + Régua do Plano | 04 | P1 | 5 | 14 |
| 17 | M-09 | Tela do ativo: gráfico com faixas, BBDC3F separado | 03 | P1 | 5 | 10, 14 |
| 18 | A-08 | Eventos preliminares intradiários (in-app) | 04 | P1 | 3 | 09, 15 |
| 19 | S-01 | Login single-user, CSRF, headers e CSP | 06 | P0* | 5 | 06 |
| 20 | A-09 | PWA instalável, offline datado, atualização segura do SW | 04 | P1 | 3 | 07 |
| 21 | A-04 | Web Push: opt-in, teste, unsubscribe, outbox e entrega | 04 | P1 | 8 | 15, 19, 20 |
| 22 | A-10 | Quiet hours, limite diário, conteúdo genérico na tela bloqueada | 04 | P1 | 3 | 21 |
| 23 | A-05 | Som opcional em primeiro plano | 04 | P2 | 2 | 21 |
| 24 | A-06 | Notícias com proveniência + revisão extraordinária | 04 | P1 | 5 | 03, 15 |
| 25 | R-02 | Experimento de observação manual + cotação manual | 07 | P2 | 3 | 07 |
| 26 | F-02 | Harness E2E Playwright + evidência sanitizada | 01 | P0 | 3 | 06 |
| 27 | R-04 | Benchmark fetch × SSE × WebSocket | 07 | P2 | 3 | 07 |
| 28 | F-03 | Lighthouse CI e budgets de performance | 01 | P1 | 2 | 20 |
| 29 | P-07 | Backup/restauração, exportação e exclusão de dados | 02 | P1 | 3 | 11, 19 |
| 30 | A-07 | Homologação manual de push em iPhone/desktop/Android | 04 | P1 | 2 | 21, 22 |
| 31 | S-07 | Experimento Preact/compat (ADR-0001) | 06 | P2 | 3 | 28 |
| 32 | S-06 | Hardening: threat model revisado, `code-review`, runbooks | 06 | P0* | 3 | 21, 29 |
| 33 | S-08 | Estudo de hospedagem (sem contratar) | 06 | P2 | 2 | 32 |
| 34 | M-10 | Cotação em segundos via MetaTrader 5 da corretora ✅ | 03 | P1 | 5 | — |
| 35 | M-11 | Série BBDC3F (fracionário) no gráfico do ativo | 03 | P3 | 2 | 17 |
| 36 | P-08 | Tela “Posição” no menu (cartão da carteira no estilo do app XP; adendo de 10/11) ✅ | 02 | P2 | 3 | 35 |
| 37 | D-03 | Fundação shadcn/ui + Radix no design system (A1; fase 1 ✅, fase 2 ready) | 05 | P1 | 5 | — |
| 38 | S-03 | E2E sob a CSP estrita do celular (build/preview) | 06 | P1 | 2 | — |
| 39 | M-12 | Histórico diário do MT5 (≥ 20 pregões) para o Conselheiro | 03 | P1 | 3 | — |
| 40 | M-13 | Cabeçalho e “Resumo do dia” do gráfico como o app da corretora ✅ | 03 | P1 | 2 | — |
| 41 | M-14 | Cor da etiqueta do último preço e do doji como o Home Broker ✅ | 03 | P2 | 1 | — |
| 42 | M-15 | Lista de ativos, volume do dia e cabeçalho “Dia + Candle” como o Home Broker ✅ | 03 | P1 | 3 | — |

\*P0 antes de qualquer exposição fora do localhost. Estimativa relativa em pontos (1, 2, 3, 5, 8).

Frontier inicial: **01, 02, 03**.

## Épicos
[EPIC-01 Foundation](EPIC-01-foundation.md) · [EPIC-02 Portfolio](EPIC-02-portfolio.md) · [EPIC-03 Market data](EPIC-03-market-data.md) · [EPIC-04 Alerts & push](EPIC-04-alerts-push.md) · [EPIC-05 Design system](EPIC-05-design-system.md) · [EPIC-06 Security & quality](EPIC-06-security-quality.md) · [EPIC-07 Quote provenance research](EPIC-07-quote-provenance-research.md)

## Definition of Done (todos os tickets)
1. Critérios de aceite verificados com evidência (saída de comando, screenshot, log) anexada ao ticket.
2. TDD nos seams acordados para regra financeira, frescor, alertas, dedup, contratos e autorização.
3. `pnpm lint`, `typecheck` e testes relevantes verdes, com a saída real colada.
4. A11y: axe sem violações novas nas telas tocadas; teclado ok.
5. Skill `code-review` executada; bloqueadores corrigidos.
6. Docs/ADR/glossário atualizados quando o comportamento mudar.
7. Nenhum segredo, PII ou dado da conta XP em código, logs ou evidências.
8. Handoff atualizado quando o ticket encerra uma fase.
