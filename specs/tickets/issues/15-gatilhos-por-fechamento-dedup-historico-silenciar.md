# 15: Gatilhos por fechamento + dedup + histórico + silenciar

**What to build:** após o fechamento, o job avalia o plano e grava eventos únicos por episódio; a tela “Plano e alertas” lista o histórico e permite silenciar/reativar.

**Blocked by:** 10, 14

**Status:** ready-for-agent

- **Alias:** A-02 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-04-alerts-push](../EPIC-04-alerts-push.md)

**CA:**
- [ ] Fechamento < 12,40 ⇒ um `REVISAR_RISCO` por episódio; 12,00 e 11,50 escalam.
- [ ] Recuperação 13,40 conforme DR-11 (2 fechamentos oficiais ≥ 13,40 + volume ≥ média de 20 pregões); reserva mínima R$ 200,00 (DR-12).
- [ ] Histerese R$ 0,10; reexecução do job não duplica eventos.
- [ ] Evento + outbox na mesma transação; nenhum push dentro da transação.
**Testes:** domínio (dedupKey, histerese); integração com dois jobs concorrentes.

## Comments
