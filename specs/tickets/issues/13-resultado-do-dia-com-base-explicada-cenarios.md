# 13: Resultado do dia com base explicada + cenários

**What to build:** a Visão geral mostra o resultado do dia com tooltip da base e uma tabela de cenários de baixa e de alta.

**Blocked by:** 07

**Status:** ready-for-agent

- **Alias:** P-05 · **Prioridade/estimativa:** P1 · 3 pts · **Épico:** [EPIC-02-portfolio](../EPIC-02-portfolio.md)

**CA:**
- [ ] 13,28 com fechamento anterior 13,03 ⇒ R$ 10,00 (+1,92%); tooltip cita que a XP pode exibir 1,97% (base no valor aplicado).
- [ ] Cenários DR-19 exibidos; 18–20 rotulado “hipotético”.
**Testes:** domínio (DR-07); E2E visual.

## Comments
- 09/11/2026 (fechamento do 06): novo caso independente da XP para os testes do DR-07 — captura 16:51, BBDC3 R$ 13,43, fechamento anterior 13,03 ⇒ resultado do dia **R$ 16,00**; app (base fechamento anterior, R$ 521,20) ⇒ **+3,07%**; XP exibiu **3,15%** (= 16,00 ÷ 508,40, base valor aplicado — confirma o INF A6).
- 10/11/2026 (sessão 9): o resultado do dia já existe (`holdings[].day` no `GET /portfolio`, tela Posição, ticket 36) com a base explicada num (i); falta aqui só a tabela de cenários DR-19 e o resultado do dia na Início.
