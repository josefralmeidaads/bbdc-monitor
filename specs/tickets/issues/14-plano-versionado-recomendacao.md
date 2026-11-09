# 14: Plano versionado + recomendação

**What to build:** a Visão geral mostra o rótulo atual (`MANTER` por padrão) e “Entender motivo” abre regra, versão do plano, cotação usada, confiança, limitações e ação manual sugerida.

**Blocked by:** 07, 11

**Status:** ready-for-agent

- **Alias:** A-01 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-04-alerts-push](../EPIC-04-alerts-push.md)

**CA:**
- [ ] Sem gatilho ⇒ `MANTER`. Dado `DESATUALIZADO`/`INDISPONIVEL` ⇒ `DADOS_INSUFICIENTES`.
- [ ] Nenhum texto imperativo de compra/venda; disclaimer presente.
**Testes (TDD):** `evaluatePlan` com DR-08/DR-10; E2E do diálogo.

## Comments
