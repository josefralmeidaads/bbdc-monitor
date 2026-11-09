# 11: Lançamentos manuais, estorno, histórico e auditoria

**What to build:** registrar compra/venda/provento/desdobramento com confirmação; ver o histórico; estornar com motivo; ver a trilha de auditoria.

**Blocked by:** 06

**Status:** ready-for-agent

- **Alias:** P-04 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-02-portfolio](../EPIC-02-portfolio.md)

**CA:**
- [ ] Venda de 10 com líquido R$ 142,00 ⇒ quantidade 30, custo total R$ 381,30, custo médio R$ 12,71, realizado R$ 14,90.
- [ ] Venda > posição ⇒ 422. Mesma `Idempotency-Key` com payload diferente ⇒ 409; mesmo payload ⇒ mesma resposta.
- [ ] Estorno cria lançamento inverso; nada é apagado; `audit_logs` com antes/depois.
- [ ] Proventos fora do P&L bruto.
**Testes:** domínio (custo médio, desdobramento), integração com transação TypeORM (rollback em falha), E2E do formulário.

## Comments
