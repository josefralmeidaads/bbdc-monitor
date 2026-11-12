# 030 — Domínio e regras financeiras

> Equivale ao `specs/product/` citado no briefing §13 (fonte de verdade da carteira, fluxos de manutenção, alertas e cenários de risco).

## Regras

**DR-01 — Dinheiro.** `Decimal` (decimal.js, precisão 20). Preço interno até 4 casas; totais com 2 casas. Exibição HALF_UP com 2 casas. Proibido `number` para valores contábeis no domínio.

**DR-02 — Fonte de verdade da posição.** A posição deriva do **livro de transações**. Seed inicial: `BUY 40 BBDC3 (market=FRACIONARIO, ticker de execução BBDC3F) total R$ 508,40, data informada pelo usuário`. Caixa: `cash_ledger` com orçamento R$ 1.000,00 e saldo não aplicado de referência R$ 491,60 (reconciliável). O preço médio R$ 12,65 da XP **não** entra em nenhum cálculo. **Reconciliação aprovada em 09/11/2026:** lançamento `CASH_RECONCILIATION −R$ 5,04` com motivo “diferença observada na XP em 09/11/2026 — a identificar” ⇒ saldo não aplicado atual **R$ 486,56**. O seed mantém R$ 491,60 como saldo inicial (critério final 2 do briefing) e o histórico mostra a reconciliação.

**DR-03 — P&L bruto não realizado.** `grossPnl = quantity × latestEligiblePrice − actualTotalCost`; `grossPnlPct = grossPnl ÷ actualTotalCost × 100`. Custo zero ⇒ % indefinido (exibir “—”).

**DR-04 — Preço elegível.** BBDC3 lote padrão, `dataQuality ∈ {ATRASADO, ULTIMO_FECHAMENTO, DESATUALIZADO}` com `marketTimestamp` válido; o mais recente por `marketTimestamp` (não por `receivedAt`). DESATUALIZADO é exibido com aviso, mas não alimenta gatilhos (DR-10). Sem preço elegível ⇒ `DADOS_INSUFICIENTES`.

**DR-05 — Custo após operações.** Custo médio ponderado. Compra: soma custo total efetivo (incluindo taxas que o usuário informar). Venda: reduz quantidade e custo proporcionalmente ao custo médio; **P&L realizado** = valor líquido informado − custo médio × quantidade vendida, registrado separadamente. Impostos e proventos ficam fora do P&L bruto.

**DR-06 — Imutabilidade.** Nenhum lançamento é editado ou apagado silenciosamente: correção = estorno + novo lançamento, com `audit_logs` (quem, quando, antes/depois, motivo). **Implementação (ticket 11, 11/11/2026):** o estorno é um registro em `transaction_reversals` (motivo obrigatório) que tira o original do **livro efetivo**; o livro é reprocessado em ordem de pregão, então o realizado de vendas posteriores pode mudar (o `after` gravado na auditoria daquelas vendas é a foto do momento, não é reescrito). O caixa recebe um movimento `REVERSAL` com o inverso exato do `TRANSACTION` gravado com o original. Estorno recusado (422) se alguma operação posterior deixar de fechar ou se o lançamento mexe no caixa mas não tem movimento gravado (o lançamento inicial do seed). O banco recusa UPDATE/DELETE em `transactions`, `transaction_reversals`, `cash_ledger` e `audit_logs` (gatilho).

**DR-07 — Resultado do dia.** `dayResult = qtyAtSessionOpen × (price − previousClose)`; `dayPct = dayResult ÷ (qtyAtSessionOpen × previousClose) × 100`. Exemplo: 13,28 / 13,03 ⇒ R$ 10,00 / **+1,92%**. A XP exibiu 1,97% (base = valor aplicado, INF A6); o app explica a diferença num tooltip. Base aprovada pelo investidor em 09/11/2026.
**DR-07 v2 (decisão do investidor por seleção em 11/11/2026, após a 1ª compra no meio do pregão):** `dayResult = qtyNow × price − qtyAtSessionOpen × previousClose − Σ compras do pregão (custo pago) + Σ vendas do pregão (líquido)`; `dayPct = dayResult ÷ (qtyAtSessionOpen × previousClose + Σ compras do pregão) × 100`; referência do dia (linha do gráfico) = `(qtyAtSessionOpen × previousClose + compras − vendas) ÷ qtyNow`; badge = `qtyNow`. Proventos fora (DR-17); eventos só mudam a quantidade. Sem operação no dia, coincide com a regra original. Provado contra o Home Broker da XP em 11/11: a 13,53 ⇒ “75 C R$ 8,45”, linha 13,42; a 13,42 ⇒ “75 C R$ 0,20” (a regra antiga dava “40 C R$ 8,80” e “40 C R$ 4,40”, omitindo −R$ 0,35 e −R$ 4,20 das 35 compradas a 13,54). A tela Carteira da XP usa outra conta (`75 × (preço − fech. anterior)`, ex. R$ 15,75 a 13,52) — não copiar. **Antes do 1º negócio do pregão** (decisão do investidor, 12/11/2026): o badge continua no resultado do pregão anterior **com a data** (ex.: “75 C · 11/11 −R$ 9,55”); não vira para R$ 0,00 como a XP.

**DR-08 — Plano (versionado, editável).** Valores default:

| Faixa / nível | Condição | Rótulo | Base |
|---|---|---|---|
| Contexto de entrada | 12,60–12,90 | (informativo) | — |
| Risco N1 | preço < 12,40 | `REVISAR_RISCO` | fechamento (confirmado) / intraday (preliminar) |
| Risco N2 | preço ≤ 12,00 | `REVISAR_RISCO` (escalado) | idem |
| Risco N3 | preço ≤ 11,50 | `REVISAR_RISCO` (escalado) | idem |
| Recuperação | confirmação ≥ 13,40 (DR-11) | `AVALIAR_COMPRA` (até 20 ações) | fechamento |
| Venda parcial | 14,00–14,50 | `AVALIAR_VENDA` (parcial) | fechamento |
| Realização | 15,00–16,00 | `AVALIAR_VENDA` (reavaliar realização) | fechamento |
| Realização | 17,00–18,00 | `AVALIAR_VENDA` (reavaliar realização) | fechamento |
| Cenário otimista | 18,00–20,00 | (cenário hipotético; sem gatilho) | — |

**DR-09 — Default.** Sem gatilho ativo ⇒ `MANTER`, com texto “Nenhuma condição do plano exige ação. Próxima revisão: <data>”.

**DR-10 — Gates de dados.** `AVALIAR_COMPRA`/`AVALIAR_VENDA` só com base **fechamento** (`ULTIMO_FECHAMENTO`, fonte oficial ou provedor) do pregão mais recente. Com dado intradiário `ATRASADO`, somente eventos **preliminares** in-app (sem push por padrão). `DESATUALIZADO`/`INDISPONIVEL` ⇒ `DADOS_INSUFICIENTES`. **Fonte do fechamento (decisão do investidor, 10/11/2026):** o último candle do pregão no MT5 da corretora vale como fechamento do provedor; o COTAHIST oficial (ticket 10) confere/corrige depois, com a diferença registrada.

**DR-11 — Confirmação de recuperação (aprovada pelo investidor em 09/11/2026).** Dois fechamentos oficiais consecutivos ≥ R$ 13,40 **e**, se houver volume, volume do pregão ≥ média de 20 pregões. Sem volume ⇒ confiança “baixa: volume não verificado”.

**DR-12 — Restrições de compra.** Sugestão ≤ 20 ações; `20 × preço ≤ saldo reconciliado` (ex.: 20 × 13,40 = R$ 268,00 ⇒ restaria R$ 223,60); aviso de concentração (100% em um ativo) sempre exibido; reserva mínima configurável, **default R$ 200,00** (aprovado em 09/11/2026); se a compra sugerida violar a reserva, a quantidade sugerida é reduzida e o motivo explicado.

**DR-13 — Risco.** Nunca gerar stop automático nem dizer que vender “protege”. Texto: “Revise fundamentos e notícias; a decisão é sua.”

**DR-14 — Dedup e histerese.** `dedupKey = ruleId:planVersion:level:basis:episodeStart`. Episódio começa no primeiro cruzamento e só **rearma** quando o fechamento volta além do limite com histerese de R$ 0,10 (configurável). Preliminar intradiário: no máximo 1 por nível por pregão.

**DR-15 — Notícias materiais.** Classificação sugerida (palavras-chave: inadimplência, provisões, resultado, governança, regulação, guidance) **confirmada pelo usuário** antes de virar `REVISAO_EXTRAORDINARIA`. Dedup por hash da URL canônica + fonte.

**DR-16 — Saída de recomendação.** `{label, ruleId, planVersion, quoteId, basis, explanation, confidence, limitations[], suggestedManualAction, evaluatedAt}`. Nunca uma ordem.

**DR-17 — Eventos corporativos.** `SPLIT`/`REVERSE_SPLIT`/`BONUS` ajustam quantidade e custo unitário preservando custo total; `DIVIDEND`/`JCP` são proventos (fora do P&L bruto). Nunca inferir operações a partir de variações de preço.

**DR-18 — Revisões agendadas.** Avaliação diária ~30 min após o call de fechamento em pregões; resumo semanal às sextas. Horários vêm da configuração do calendário B3.

**DR-19 — Cenários (40 ações, custo R$ 508,40).**

| Preço | Posição | P&L bruto | % |
|---|---|---|---|
| 11,50 | 460,00 | −48,40 | −9,52 |
| 12,00 | 480,00 | −28,40 | −5,59 |
| 12,40 | 496,00 | −12,40 | −2,44 |
| 12,71 | 508,40 | 0,00 | 0,00 |
| 13,03 | 521,20 | 12,80 | 2,52 |
| 13,10 | 524,00 | 15,60 | 3,07 |
| 13,28 | 531,20 | 22,80 | 4,48 |
| 13,40 | 536,00 | 27,60 | 5,43 |
| 14,00 | 560,00 | 51,60 | 10,15 |
| 14,50 | 580,00 | 71,60 | 14,08 |
| 18,00 | 720,00 | 211,60 | 41,62 |
| 20,00 | 800,00 | 291,60 | 57,36 |

Valores conferidos com `decimal.Decimal` (HALF_UP) em 09/11/2026; usar como literais nos testes.

## Glossário
Ver [GLOSSARY.md](../GLOSSARY.md).
