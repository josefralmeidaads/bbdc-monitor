# 29: Backup/restauração, exportação e exclusão

**What to build:** exportar JSON completo, apagar todos os dados com confirmação dupla, script de backup e restauração testado.

**Blocked by:** 11, 19

**Status:** ready-for-agent

- **Alias:** P-07 · **Prioridade/estimativa:** P1 · 3 pts · **Épico:** [EPIC-02-portfolio](../EPIC-02-portfolio.md)

**CA:**
- [ ] Restauração em banco limpo reproduz o `GET /portfolio` idêntico.
- [ ] Exclusão exige reautenticação.

## Comments
- 10/11/2026 (sessão 10): auditoria de persistência — sem backup (única cópia no volume `bbdc-monitor_pgdata`). **Decisão do investidor:** backup local automático + restauração testada **antes** do bloco 1 (RETOMADA §2, bloco 0).
