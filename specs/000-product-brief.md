# 000 — Product Brief: BBDC Monitor

- **Status:** Rascunho Fase 0 (aguardando gate da Fase 1)
- **Fonte:** `CLAUDE_MASTER_BBDC_MONITOR_TYPEORM_XP_COMPLETO.md` §0–13 (especificação cumulativa)

## Objetivo
PWA privado e single-user que ajuda **um investidor iniciante** a seguir um plano de 3–6 meses para **40 ações BBDC3** (compradas via BBDC3F), com P&L bruto transparente, cotações com proveniência e idade, alertas de **revisão** (nunca ordens) e histórico auditável.

## Regra de ouro
O app existe para **cumprir o plano**, não para copiar o home broker, fazer day trade ou virar produto comercial. Default = **MANTER**. A decisão final é sempre humana.

## Fonte de verdade da carteira
| Item | Valor |
|---|---|
| Ativo / mercado de compra | BBDC3 / fracionário BBDC3F |
| Quantidade | 40 |
| Custo total efetivo | R$ 508,40 |
| Custo unitário efetivo | R$ 12,71 (a XP exibiu R$ 12,65 em algum momento; **não usar**) |
| Orçamento de referência | R$ 1.000,00 |
| Saldo não aplicado de referência | R$ 491,60 (editável/reconciliável) |

A captura da Carteira XP de 09/11/2026 confirma custo R$ 12,71 e P&L R$ 22,80 (4,48%) a R$ 13,28 ([investigação](research/xp-quote-latency-investigation.md) A1).

## Personas e contexto de uso
- Investidor único; consulta no iPhone (PWA instalado) e no desktop; revisão diária pós-pregão e semanal às sextas.
- Opera **manualmente** na XP; o app nunca acessa a conta.

## Telas do MVP
1. Visão geral · 2. Ativo BBDC3 · 3. Plano e alertas · 4. Notícias · 5. Histórico da carteira · 6. Configurações (+ painel “Transparência da cotação”).

## Não objetivos
Corretora integrada, ordens automáticas, day trade, previsões garantidas, aconselhamento automático, multiusuário comercial, alta frequência, streaming tick-by-tick, billing, landing page, credenciais XP.

## Métricas de sucesso
- 100% das cotações exibidas com fonte e idade; zero preço fictício.
- Zero notificação duplicada ou enganosa por evento.
- Critérios de aceite §7 do briefing verdes no CI.
- O investidor entende “por que” de cada rótulo em até 1 toque (“Entender motivo”).

## Índice
Ver [README](README.md) para requisitos, ADRs, tickets e matriz de rastreabilidade.
