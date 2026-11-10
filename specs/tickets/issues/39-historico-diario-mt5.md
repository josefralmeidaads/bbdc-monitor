# 39: Histórico diário do MT5 (≥ 20 pregões) para o Conselheiro

**What to build:** guardar fechamento e volume diários do BBDC3 (lote padrão) de pelo menos 20 pregões, lidos do MT5 pela ponte (só leitura), para a confirmação de recuperação DR-11 (dois fechamentos ≥ R$ 13,40 e volume ≥ média de 20 pregões) e para o resultado do dia ter base mesmo com falhas nas barras M1.

**Blocked by:** —

**Status:** ready-for-agent

- **Prioridade/estimativa:** P1 · 3 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md) · origem: auditoria da sessão 9

**CA:**
- [ ] Decisão do investidor (10/11/2026): o **último candle do pregão no MT5 vale como fechamento do provedor** (DR-10); quando o COTAHIST (ticket 10) existir, ele confere/corrige e a diferença fica registrada.
- [ ] ≥ 20 pregões de fechamento + volume no banco, reimportação idempotente, só lote padrão para a regra (fracionário separado, ADR-0006 §4).
- [ ] Falha/lacuna de pregão é dita (“pregão sem dado”), nunca preenchida por estimativa.
**Testes:** integração idempotente; ponte (`test_bridge.py`) para o período diário.

## Comments
- 10/11/2026 (sessão 9): o banco tinha só 6 pregões de M1 (03–10/11, ~440 barras por pregão de ~475 min).
