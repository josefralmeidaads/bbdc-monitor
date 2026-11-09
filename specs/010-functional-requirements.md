# 010 — Requisitos funcionais

Prioridade: **P0** (MVP bloqueante), **P1** (MVP), **P2** (pós-MVP). Critérios de aceite (CA) são testáveis; regras citadas em [030](030-domain-and-financial-rules.md).

| ID | Requisito | Prior. | Critérios de aceite |
|---|---|---|---|
| RF-01 | **Visão geral:** valor estimado da posição, custo, P&L bruto R$/%, saldo não aplicado, status do mercado, fonte, timestamp e idade da cotação. | P0 | CA1: com BBDC3 = 13,10 ⇒ posição R$ 524,00; P&L R$ 15,60 (+3,07%). CA2: com 13,03 ⇒ R$ 521,20; R$ 12,80 (+2,52%). CA3: sem cotação válida ⇒ “DADOS_INSUFICIENTES” e P&L “—”, nunca valor fictício. CA4: lucro **não realizado** visualmente distinto de caixa. |
| RF-02 | **Recomendação em linguagem natural** com rótulo (`MANTER`, `AVALIAR_COMPRA`, `AVALIAR_VENDA`, `REVISAR_RISCO`, `DADOS_INSUFICIENTES`) e botão “Entender motivo” (regra, versão do plano, cotação usada, confiança, limitações, ação manual sugerida). | P0 | CA: sem gatilho ⇒ `MANTER`; nenhum texto imperativo de compra/venda; disclaimer visível. |
| RF-03 | **Resultado do dia** com base explícita (DR-07). | P1 | CA: 13,28 com fechamento anterior 13,03 ⇒ R$ 10,00 (+1,92% sobre o valor no fechamento anterior); tooltip explica que a XP pode exibir 1,97% (base no valor aplicado). |
| RF-04 | **Cenários** de baixa e alta (tabela DR-19), rotulados como hipotéticos. | P1 | CA: 11,50 ⇒ −R$ 48,40 (−9,52%); 20,00 ⇒ +R$ 291,60 (+57,36%) “cenário otimista hipotético”. |
| RF-05 | **Tela do ativo:** gráfico 1D/1S/1M/3M/6M com faixas do plano e custo, legenda, fonte e atraso; BBDC3F separado com aviso de liquidez. | P1 | CA: 1D com fonte gratuita mostra pontos disponíveis + aviso “intraday indisponível no plano gratuito” se não houver; sem overflow em 320 px; tabela alternativa acessível. |
| RF-06 | **Plano e alertas:** faixas editáveis com confirmação e versão; histórico de gatilhos; silenciar/reativar regra. | P0 | CA: edição gera nova `planVersion` + audit log; eventos antigos mantêm a versão original. |
| RF-07 | **Histórico da carteira:** lançamentos manuais (compra, venda, ajuste de caixa, provento, desdobramento) com confirmação; estorno em vez de edição silenciosa. | P0 | CA: lançar venda de 10 a R$ 14,20 recalcula quantidade 30, custo médio inalterado R$ 12,71, P&L realizado separado; trilha de auditoria registrada. |
| RF-08 | **Transparência da cotação:** fonte, ticker, mercado, tipo de preço, horário do último negócio, horário da coleta, atualização da tela, atraso estimado, qualidade, link dos termos. | P0 | CA: timestamp ausente ⇒ “NÃO INFORMADO” (nunca “0s”); estados conforme [040](040-data-sources-and-freshness.md). |
| RF-09 | **Notícias** com fonte, data, link, classificação cautelosa e motivo da relevância; marcação manual de “material negativa” ⇒ `REVISAO_EXTRAORDINARIA`. | P1 | CA: mesma notícia (URL canônica) não aparece duas vezes; sem fonte licenciada definida ⇒ módulo desabilitado com explicação (R-05). |
| RF-10 | **Web Push opt-in**, teste de push, unsubscribe, horário silencioso, conteúdo genérico na tela bloqueada. | P1 | CA: permissão só por gesto; 410 desativa subscription; zero duplicata por `dedupKey`. |
| RF-11 | **Som opcional** com app aberto, após consentimento, com alternativa visual. | P2 | CA: sem consentimento, nenhum áudio; respeita `prefers-reduced-motion` e modo silencioso do app. |
| RF-12 | **Configurações:** instalação PWA (instruções iOS), permissões, tema claro/escuro/sistema, quiet hours, exportar e apagar dados. | P1 | CA: exportação JSON completa; exclusão exige confirmação dupla. |
| RF-13 | **Reconciliação de saldo e orçamento** manual. | P1 | CA: alterar saldo exige motivo; histórico preservado. |
| RF-14 | **Autenticação single-user** antes de qualquer exposição fora do localhost. | P0 (antes de deploy) | CA: rotas `/api/v1/*` exceto `health` exigem sessão; rate limit no login. |
| RF-15 | **Experimento de observação manual** (registro de preços vistos na XP + snapshot do PWA no mesmo instante). | P2 | CA: nenhum campo pede credencial XP; exporta CSV conforme template. |
| RF-17 | **Atualizar agora** (botão e, no PWA, gesto de puxar para baixo): rebusca a API; o servidor só consulta o provedor se o último snapshot for mais velho que a cadência da fonte (limite: 1 consulta/5 min). | P1 | CA: sem dado novo ⇒ mensagem “A fonte ainda não publicou preço novo — último negócio às HH:mm (há X min)”; nunca anima o número como se tivesse mudado; respeita cota (RNF-11). |
| RF-16 | **Offline:** shell + último snapshot claramente datado como “offline — dado de dd/MM/yyyy HH:mm”. | P1 | CA: E2E offline exibe banner e não mostra “ao vivo”. |

Não haverá: endpoint de ordens, campo de credencial XP, scraping, sincronização não oficial.
