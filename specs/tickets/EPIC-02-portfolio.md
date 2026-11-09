# EPIC-02 — Portfolio

Objetivo: carteira correta, auditável e editável sem reescrever história. Requisitos: RF-01, RF-03, RF-04, RF-07, RF-12, RF-13; DR-01..07, DR-17, DR-19; critérios finais 2 e 3.

## 06 · Carteira inicial ponta a ponta com cotação fake (P-01) — P0 · 5 pts
**Entrega:** a Visão geral mostra 40 BBDC3, custo R$ 508,40, custo médio R$ 12,71, saldo R$ 486,56 (R$ 491,60 − reconciliação R$ 5,04, DR-02), valor da posição e P&L bruto calculados a partir de uma cotação do `FakeProvider`, com selo “Fonte de teste”.
**Bloqueado por:** 04, 05.
**Áreas:** domínio (portfolio math), migrations (transactions, cash_ledger, quote_snapshots), seed, `GET /portfolio`, tela Visão geral.
**CA:**
- [ ] 13,10 ⇒ R$ 524,00 / R$ 15,60 / +3,07%; 13,03 ⇒ R$ 521,20 / R$ 12,80 / +2,52%; 13,28 ⇒ R$ 531,20 / R$ 22,80 / +4,48%.
- [ ] Sem cotação ⇒ “DADOS_INSUFICIENTES” e P&L “—”.
- [ ] O valor R$ 12,65 não aparece em lugar nenhum.
- [ ] Lucro não realizado visualmente separado do caixa; 320 px sem overflow.
**Testes (TDD):** domínio com a tabela DR-19 (literais); integração `GET /portfolio`; E2E da Visão geral.

## 11 · Lançamentos manuais, estorno, histórico e auditoria (P-04) — P0 · 5 pts
**Entrega:** registrar compra/venda/provento/desdobramento com confirmação; ver o histórico; estornar com motivo; ver a trilha de auditoria.
**Bloqueado por:** 06.
**CA:**
- [ ] Venda de 10 com líquido R$ 142,00 ⇒ quantidade 30, custo total R$ 381,30, custo médio R$ 12,71, realizado R$ 14,90.
- [ ] Venda > posição ⇒ 422. Mesma `Idempotency-Key` com payload diferente ⇒ 409; mesmo payload ⇒ mesma resposta.
- [ ] Estorno cria lançamento inverso; nada é apagado; `audit_logs` com antes/depois.
- [ ] Proventos fora do P&L bruto.
**Testes:** domínio (custo médio, desdobramento), integração com transação TypeORM (rollback em falha), E2E do formulário.

## 12 · Reconciliação de saldo e orçamento (P-06) — P1 · 2 pts
**Entrega:** editar saldo não aplicado/orçamento informando motivo; histórico preservado.
**Bloqueado por:** 11.
**CA:** [ ] Sem motivo ⇒ bloqueado. [ ] Entrada no `cash_ledger` + audit.

## 13 · Resultado do dia com base explicada + cenários (P-05) — P1 · 3 pts
**Entrega:** a Visão geral mostra o resultado do dia com tooltip da base e uma tabela de cenários de baixa e de alta.
**Bloqueado por:** 07.
**CA:**
- [ ] 13,28 com fechamento anterior 13,03 ⇒ R$ 10,00 (+1,92%); tooltip cita que a XP pode exibir 1,97% (base no valor aplicado).
- [ ] Cenários DR-19 exibidos; 18–20 rotulado “hipotético”.
**Testes:** domínio (DR-07); E2E visual.

## 29 · Backup/restauração, exportação e exclusão (P-07) — P1 · 3 pts
**Entrega:** exportar JSON completo, apagar todos os dados com confirmação dupla, script de backup e restauração testado.
**Bloqueado por:** 11, 19.
**CA:** [ ] Restauração em banco limpo reproduz o `GET /portfolio` idêntico. [ ] Exclusão exige reautenticação.
