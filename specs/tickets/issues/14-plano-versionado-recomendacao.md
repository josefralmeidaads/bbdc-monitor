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
- 10/11/2026 (sessão 9, auditoria): nenhum código de plano existe (só o gate `DADOS_INSUFICIENTES`). Para a Posição mostrar MANTER/AVALIAR com fundamento faltam: `evaluatePlan` (TDD DR-08..12, DR-19), plano versionado (tabela + migration + seed), contrato DR-16, histórico diário (ticket 39; DR-11 exige 20 pregões), caixa reconciliado para DR-12 (ticket 12) e o Dialog CSP-safe para “Entender motivo” (bloco 2 do RETOMADA). **Decisão do investidor:** fechamento do MT5 vale como base DR-10 (COTAHIST confere depois). Revisar os bloqueios 07/11 ao começar (o 11 só pesa com uma 2ª operação).
