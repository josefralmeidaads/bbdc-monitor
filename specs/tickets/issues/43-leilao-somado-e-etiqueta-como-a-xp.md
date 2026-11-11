# 43: Leilão de fechamento somado na gravação e etiqueta do último preço como a XP

**What to build:** o investidor comparou o app com o Home Broker (prints de 10/11/2026 17:50 e 17:54, tirados na manhã de 11/11): a XP **não tem candle às 18:05** — o leilão de fechamento está **somado na barra das 17:54** (Abr 13,32 · Máx 13,33 · Mín 13,31 · Fch 13,31 · Vol 972,00K) — e o app mostrava um candle separado às 18:05. Causa: ao vivo, o terminal MT5 monta um candle próprio para o leilão; o histórico do servidor (e a XP) somam o leilão na última barra antes do call. Desde a leitura a cada 2 s (10/11), o coletor gravava a forma “ao vivo” — e repetiria isso todo pregão. Junto: a etiqueta do último preço da XP tem **caixa verde-escura fixa** e **seta** na direção do mercado.

**Blocked by:** —

**Status:** in-progress (11/11/2026, sessão 11) — código, correção de 10/11 e auditoria feitos; falta a conferência ao vivo do pregão de 11/11 e o commit (aguardando o investidor)

- **Prioridade/estimativa:** P1 · 3 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md) · origem: prints do investidor (Home Broker XP × app)

**Decisões do investidor (seleção, 11/11/2026):** (1) **somar o leilão na gravação** (banco = histórico do MT5 = XP); (2) **etiqueta como a XP: caixa verde-escura fixa, seta (e linha tracejada) na cor da direção**, pela regra do último negócio com **tick zero** (sem mudança de preço, herda a última direção) — substitui o `tagTrend` do commit `b9aea19`; (3) correção de 10/11 aplicada depois de backup, simulação e aprovação; (4) os 126 minutos de 03/11 **não** são recuperados agora.

**CA:**
- [x] Regra única no domínio (`foldClosingAuction`, `packages/domain/src/closing-auction.ts`): barras a partir do call (17:55 da grade) entram na última barra anterior **do mesmo dia**; abertura mantida, máxima/mínima com o leilão, fechamento do leilão, volume somado; idempotente; sem barra anterior na entrada, nada muda (nada se perde).
- [x] Mesma regra no coletor (`BarCollector.tick`; do call em diante lê desde 30 min antes dele, para a 17:54 vir junto), na conferência pós-pregão e no `pnpm bars:check`.
- [x] `pnpm bars:fold-auction` (simulação por padrão; `--aplicar` = backup conferido + transação `rewriteBars` + `job_runs` `bars.correction` + nova conferência de plano vazio e totais do dia iguais).
- [x] 10/11 corrigido (aprovado): BBDC3 17:54 = 13,32/13,33/13,31/13,31 vol **972.000** (18:05 removido); BBDC3F 17:54 = 13,34/13,34/13,32/13,32 vol **918** (18:03 removido). Totais do dia iguais (BBDC3 6.720.500 ações, BBDC3F 111.859; máx 13,63; mín 13,18; abertura e fechamento). Backup antes: `bbdc_dev_2026-11-11_09-16-18.dump` (restaurado e conferido). Reexecução: nada a fazer (md5 da `quote_bars` idêntico).
- [x] `bars:check` 04–10/11: banco = MT5 sem nenhuma diferença.
- [x] Etiqueta: caixa `mixHex(--gain, fundo escuro das etiquetas, 25%)` igual em alta/queda/estável; texto claro com contraste ≥ 4,5; seta e linha tracejada `--chart-up`/`--chart-down`/`--ink-2` por `trendAt` (tick zero). Sem token novo.
- [x] Build do celular: cores curtas do CSS minificado (`#fff`) lidas corretamente (antes o tema claro virava “escuro” nas etiquetas — defeito anterior ao ticket, revelado pela auditoria).
- [x] CSP estrita: 0 violação em 8 telas × 2 tamanhos × 2 temas (Zod em modo `jitless` pelo 1º import `@bbdc/contracts/strict-csp`; o `Function("")` de teste do Zod gerava `script-src eval`, também anterior ao ticket). E2E inteiro (182 + 2 pulados) também contra o build com CSP estrita (porta 4181).
- [ ] Conferência ao vivo do pregão de 11/11 (MT5 × PostgreSQL × API × gráfico) depois da abertura.

**Testes:** domínio `closing-auction.test.ts` (12), `bar-reconciliation.test.ts`, `market-calendar.test.ts`; worker `bar-collector.test.ts` (leilão no coletor e na conferência); integração `packages/database/src/bars.integration.test.ts` (`rewriteBars` transacional); web `candle-trend.test.ts` (`trendAt`), `last-price-tag.test.ts` (caixa independente da seta, contraste, `#fff`); contratos `strict-csp.test.ts`.
