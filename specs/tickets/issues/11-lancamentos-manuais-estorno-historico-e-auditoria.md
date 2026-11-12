# 11: Lançamentos manuais, estorno, histórico e auditoria

**What to build:** registrar compra/venda/provento/desdobramento com confirmação; ver o histórico; estornar com motivo; ver a trilha de auditoria.

**Blocked by:** 06

**Status:** implementado e testado (11/11/2026); **conciliação financeira com a XP em aberto** até a liquidação de 13/11 e a nota de corretagem (decisão do investidor). Ajuste de caixa manual do RF-07 pendente de decisão.

- **Alias:** P-04 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-02-portfolio](../EPIC-02-portfolio.md)

**CA:**
- [x] Venda de 10 com líquido R$ 142,00 ⇒ quantidade 30, custo total R$ 381,30, custo médio R$ 12,71, realizado R$ 14,90. (`ledger.test.ts`, `portfolio.test.ts`)
- [x] Venda > posição ⇒ 422. Mesma `Idempotency-Key` com payload diferente ⇒ 409; mesmo payload ⇒ mesma resposta. (`transactions.integration.test.ts`)
- [x] Estorno cria lançamento inverso; nada é apagado; `audit_logs` com antes/depois. (registro em `transaction_reversals` + caixa `REVERSAL` inverso; o banco recusa UPDATE/DELETE — DR-06)
- [x] Proventos fora do P&L bruto. (`incomeReceived`)
**Testes:** domínio (custo médio, desdobramento), integração com transação TypeORM (rollback em falha), E2E do formulário.

## Comments

### 11/11/2026 — implementação (sessão 12)
- **Domínio** (`packages/domain/src/ledger.ts`): `planTransaction`, `planReversal`, `replayHoldings`, `checkDraftAmounts`, `cashEffectOf`, `planCash`. Livro reprocessado em ordem de pregão; venda tira custo pelo médio sem arredondar no meio; proventos em `incomeReceived`; SPLIT/BONUS/REVERSE_SPLIT preservam o custo total (DR-17). DR-07 passou a usar o livro (uma venda anterior reduz a quantidade da abertura — antes somava como compra; defeito latente coberto por teste).
- **Banco**: migration `LedgerEntriesReversalsAudit1794900000000` (tipos novos, `unit_price`/`fees`/`executed_at`/`request_fingerprint`, `transaction_reversals`, `cash_ledger.transaction_id`/`reversal_id`, `audit_logs`, gatilho só-inserção nas 4 tabelas). Testada up→down→up no `bbdc_test`; aplicada no `bbdc_dev` depois do backup conferido `bbdc_dev_2026-11-11_10-34-44.dump` (1 lançamento e 3 movimentos de caixa intactos). `down()` recusa se houver dados do ticket 11 (restaure um backup).
- **API**: `POST /transactions` (Idempotency-Key + CSRF), `/transactions/preview`, `/transactions/{id}/reversal`, `GET /transactions`, `/cash-ledger`, `/audit-logs` (spec 050). Lançamento + caixa + auditoria numa transação com advisory lock.
- **Web**: tela Histórico (formulário com controles nativos → conferência do servidor → registrar; estorno com motivo; caixa; auditoria). O lançamento inicial não oferece estorno.
- **Testes (saída real)**: `pnpm test` 393/393 · `test:integration` 78/78 · `test:e2e` 194 + 2 pulados · `test:e2e:csp` 202 + 2 pulados (Histórico sem violação) · `test:mt5-bridge` 22/22 · typecheck 10/10 · lint 0 · build OK.
- **Revisão `code-review`** (2 subagentes, Standards + Spec) aplicada: estorno do inicial recusado (zeraria a posição sem devolver R$ 508,40), caixa do estorno vindo só do domínio (movimento gravado), chave idempotente decidida antes das regras, repetição sem auditoria = erro explícito, livro que não fecha = erro também no DR-07, teste de rollback, `down()` com mensagem, preço sem `Number`, datas/símbolo da execução de um lugar só. **Não aplicado (julgamento):** tipos enumerados em várias camadas (contrato, domínio, CHECK, rótulos — cada camada tem o seu papel); `insertAudit` em SQL parametrizado (tipagem do `jsonb` no TypeORM); estorno sem Idempotency-Key (clique duplo = 409 "já estornado", nada duplica).
- **Compra real a lançar pelo investidor** (confirmada por ele): 35 BBDC3F a R$ 13,54 = R$ 473,90, 11/11/2026 10:05:30, taxas a conferir pela nota (se houver: estorno + novo lançamento). Esperado: 75 ações · custo R$ 982,30 · médio R$ 13,10 · caixa R$ 486,56 → R$ 12,66.
- **Conciliação com a XP (prints do investidor, 11/11 10:20–10:30; ficam fora do repo):** a XP mostra 75 ações e posição R$ 1.014,00 a R$ 13,52 (= livro), mas **médio R$ 12,71 e valor aplicado R$ 953,25**: aplicou o médio antigo às 35 novas (provável recálculo só na liquidação/nota). Livro: médio R$ 13,10, aplicado R$ 982,30, P&L R$ 31,70 (XP: R$ 60,75). Resultado do dia: app R$ 8,40 (DR-07: só as 40 da abertura) × XP R$ 15,75 (75 × 0,21). Travado por teste de regressão; **nunca copiar o médio da XP**.
- **Pendências para o investidor (decidir por seleção):** (1) ajuste de caixa manual (RF-07 cita; o ticket não) — ex.: taxas da nota, diferença de −R$ 5,04 (DR-02); (2) ~~aviso quando um lançamento deixaria o caixa negativo~~ **feito em 12/11 (sessão 17)**: só aviso, com valor e contexto (“não é perda de mercado”), na conferência do Histórico (`role="alert"`) e no saldo atual da Início (sem região viva); nunca bloqueia nem corrige o caixa (`apps/web/src/cash-notice.ts`, `NegativeCashNotice.tsx`; E2E em `history.spec.ts` e `portfolio.spec.ts`); (3) `unit_price` aceita 2 casas (passo da B3) — coluna guarda 4.

### 11/11/2026 11:3x — investigação da diferença de R$ 29,05 (só leitura; nada alterado)
- **Livro (banco real, consulta só de leitura):** 2 compras (40 BBDC3F 06/11 R$ 508,40 · 35 BBDC3F 11/11 10:05:30 a R$ 13,54 = R$ 473,90, registrada pelo investidor às 11:24:49, taxas em branco = a conferir), 0 estornos; livro efetivo 75 · R$ 982,30 · médio 13,097333 (exibido R$ 13,10); caixa 491,60 − 5,04 − 473,90 = **R$ 12,66** (= “Disponível” da XP); 1 auditoria (40→75, 12,71→13,10, 486,56→12,66).
- **Aritmética provada:** XP “valor aplicado” R$ 953,25 = 75 × 12,71 (não é soma de custos). 982,30 − 953,25 = **29,05 = 35 × (13,54 − 12,71)**: a XP aplica às 35 novas o médio das 40 antigas. Nenhum arredondamento, taxa ou conversão BBDC3F→BBDC3 do app entra nessa diferença.
- **Causa provável (a confirmar):** a XP só incorpora uma compra ao preço médio na **liquidação (D+2)**, com as taxas da nota. Evidência: 40 compradas sex 06/11 ⇒ médio R$ 12,65 em 09/11 (antes de liquidar, sem taxas) e R$ 12,71 em 11/11 (liquidadas ter 10/11, = 508,40 ÷ 40, com taxas). **Previsão testável:** depois da liquidação das 35 (sex 13/11/2026), o médio da XP deve ir para ≈ (982,30 + taxas da nota de 11/11) ÷ 75 ≈ R$ 13,10.
- **Hipótese alternativa:** preço médio editado manualmente na XP (“Editar preço médio”) e congelado — o investidor confirma se usou.
- **Documentos da XP para fechar:** nota de corretagem de 11/11 (35 BBDC3F: líquido, taxas, data de liquidação); nota de 06/11 (40 BBDC3F: 506,00 + 2,40?); extrato da conta (débitos de 473,90 e taxas; também a origem dos −R$ 5,04 do DR-02); tela “Editar preço médio”; print da Carteira/Detalhes em 13/11 depois da liquidação.


### 11/11/2026 12:1x — auditoria dos badges do gráfico e DR-07 v2 (decisão do investidor por seleção)
- **Antes:** badge “40 C R$ x” = quantidade NA ABERTURA × (preço − fechamento anterior 13,31); linha = fechamento anterior (`apps/api/src/bars.ts` `positionOf` → `computeDayResult`; `PriceChart.tsx`). A compra do pregão ficava fora: a 13,42 mostrava “40 C R$ 4,40”, omitindo −R$ 4,20 das 35 compradas a 13,54.
- **XP (fórmula deduzida e provada em 2 momentos):** “75 C” = quantidade atual; valor = 40 × (P − 13,31) + 35 × (P − 13,54); linha = (40 × 13,31 + 473,90) ÷ 75 = 13,4173. A 13,53 ⇒ R$ 8,45 (Home Broker 10:15, linha 13,42); a 13,42 ⇒ R$ 0,20. A tela Carteira da XP usa outra conta (75 × variação, R$ 15,75 a 13,52).
- **Agora (DR-07 v2, spec 030):** resultado do dia = valor agora − abertura × fech. anterior − compras do pregão + vendas do pregão; badge = quantidade ATUAL; linha = referência do dia (não é o preço médio). Mesma função na Posição/Início e no gráfico. Banco real (só leitura, 12:12, P = 13,48): `{"quantity":75,"reference":"13.42","dayResult":"4.70","dayPct":"0.47"}` = 75 × 13,48 − 532,40 − 473,90.
- **Testes de regressão:** `day-result.test.ts` (compra no pregão a 13,53/13,42/13,52, primeira compra do dia, venda parcial e total no pregão, desdobramento, provento, lançamento de pregão posterior, livro corrompido) · integração `transactions.integration.test.ts` (gráfico 75 C R$ 0,20 → estorno → 40 C R$ 4,40) e `portfolio.integration.test.ts` (dia da compra: R$ 7,60).
