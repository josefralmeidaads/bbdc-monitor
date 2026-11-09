# 24: Notícias com proveniência

**What to build:** lista de notícias da fonte aprovada no ticket 03 com fonte, data, link e motivo; marcar como material ⇒ `REVISAO_EXTRAORDINARIA`.

**Blocked by:** 03, 15

**Status:** ready-for-agent

- **Alias:** A-06 · **Prioridade/estimativa:** P1 · 5 pts · **Épico:** [EPIC-04-alerts-push](../EPIC-04-alerts-push.md)

**CA:**
- [ ] Dedup por URL canônica;
- [ ] sem fonte aprovada ⇒ módulo desabilitado com explicação;
- [ ] allowlist de domínios (anti-SSRF).

## Comments

- 09/11/2026: fonte definida pelo ticket 03 — CVM IPE (Código CVM 906), dedup por Protocolo_Entrega+Versao, allowlist dados.cvm.gov.br; entrada manual; UI informa atualização semanal (ADR-0007).
