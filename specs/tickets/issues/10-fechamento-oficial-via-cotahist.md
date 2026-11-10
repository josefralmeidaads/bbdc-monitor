# 10: Fechamento oficial via COTAHIST

**What to build:** importação diária do arquivo oficial da B3 grava o fechamento de BBDC3 (lote) e BBDC3F (fracionário) como `ULTIMO_FECHAMENTO`/`B3_COTAHIST`; divergências com o provedor são registradas.

**Blocked by:** 02, 08

**Status:** ready-for-agent

- **Alias:** M-07 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md)

**CA:**
- [ ] Parser validado contra o layout oficial (códigos de mercado confirmados).
- [ ] Reimportar o mesmo arquivo é no-op.
- [ ] Histórico de 6 meses importável para o gráfico.
**Testes:** parser com fixture de linhas reais públicas; integração idempotente.

## Comments
- 10/11/2026 (sessão 9): **decisão do investidor** — até este ticket existir, o último candle do pregão no MT5 vale como fechamento do provedor (DR-10); o COTAHIST passa a conferir/corrigir e a diferença fica registrada (ticket 39).
