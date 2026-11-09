# 06: Carteira inicial ponta a ponta com cotação fake

**What to build:** a Visão geral mostra 40 BBDC3, custo R$ 508,40, custo médio R$ 12,71, saldo R$ 491,60, valor da posição e P&L bruto calculados a partir de uma cotação do `FakeProvider`, com selo “Fonte de teste”.

**Blocked by:** 04, 05

**Status:** ready-for-agent

- **Alias:** P-01 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-02-portfolio](../EPIC-02-portfolio.md)

**Áreas:** domínio (portfolio math), migrations (transactions, cash_ledger, quote_snapshots), seed, `GET /portfolio`, tela Visão geral.
**CA:**
- [ ] 13,10 ⇒ R$ 524,00 / R$ 15,60 / +3,07%; 13,03 ⇒ R$ 521,20 / R$ 12,80 / +2,52%; 13,28 ⇒ R$ 531,20 / R$ 22,80 / +4,48%.
- [ ] Sem cotação ⇒ “DADOS_INSUFICIENTES” e P&L “—”.
- [ ] O valor R$ 12,65 não aparece em lugar nenhum.
- [ ] Lucro não realizado visualmente separado do caixa; 320 px sem overflow.
**Testes (TDD):** domínio com a tabela DR-19 (literais); integração `GET /portfolio`; E2E da Visão geral.

## Comments
