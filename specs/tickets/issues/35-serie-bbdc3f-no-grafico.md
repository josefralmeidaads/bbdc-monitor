# 35: Série BBDC3F (fracionário) no gráfico do ativo

**What to build:** na tela do ativo, uma opção para ver o fracionário (BBDC3F) como série separada e opcional, sem misturar com o lote padrão (ADR-0006 §4). A API já aceita `symbol=BBDC3F` em `GET /api/v1/bars`.

**Blocked by:** 17

**Status:** ready-for-agent

- **Prioridade/estimativa:** P3 · 2 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md) · origem: code-review do ticket 17 (10/11/2026)

**CA:**
- [ ] Alternância BBDC3 / BBDC3F (ou sobreposição opcional) com rótulo claro de qual mercado está na tela.
- [ ] A posição e o resultado do dia continuam pelo ativo (BBDC3), nunca recalculados pelo preço do fracionário.
- [ ] E2E + axe; sem overflow em 320 px.
**Testes:** E2E (troca de símbolo pede `symbol=BBDC3F`), contrato.
