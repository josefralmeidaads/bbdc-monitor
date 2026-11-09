# 09: Coleta brapi pelo worker

**What to build:** o worker coleta BBDC3 e BBDC3F a cada 15 min durante o pregão e 1× após o fechamento, persiste snapshots idempotentes e a UI passa a mostrar “brapi · Gratuito · ~30 min”.

**Blocked by:** 08 e aprovação do investidor para criar conta/token na brapi

**Status:** ready-for-agent

- **Alias:** M-03 / R-03 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md)

**CA:**
- [ ] Token só no servidor; ausente ⇒ worker não coleta e o health avisa.
- [ ] 429 respeita `Retry-After`; timeout/5xx ⇒ fallback `DESATUALIZADO`.
- [ ] Dois workers simultâneos ⇒ um snapshot por `(symbol, market, source, marketTimestamp)`.
- [ ] Relatório PoC (5 pregões): comportamento de `regularMarketTime` (negócio × atualização) e `timestampSemantics` definido.
- [ ] Consumo mensal projetado ≤ 25% da cota.
**Testes:** contrato do adapter com payloads gravados e sanitizados; integração com `FakeProvider` de erros; smoke real manual opcional.

## Comments
