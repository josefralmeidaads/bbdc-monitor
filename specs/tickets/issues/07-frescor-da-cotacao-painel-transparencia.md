# 07: Frescor da cotação + painel Transparência

**What to build:** cada cotação na UI tem selo de qualidade e idade; o painel “Transparência da cotação” mostra fonte, ticker, mercado, tipo de preço, horários de negócio/coleta/tela, atraso e qualidade. Cenários do `FakeProvider` selecionáveis em dev.

**Blocked by:** 06

**Status:** ready-for-agent

- **Alias:** M-01 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md)

**CA:**
- [ ] Timestamp ausente ⇒ “NÃO INFORMADO” (nunca “0s”).
- [ ] Os cinco estados aparecem conforme a tabela da spec 040 (inclusive “feed de 15 min recebido agora ⇒ ATRASADO”).
- [ ] BBDC3F separado com aviso de liquidez; não marca a posição.
- [ ] Mudança visual sem novo `marketTimestamp` não zera a idade.
**Testes (TDD):** `classifyFreshness` com todos os casos de 090 §3; integração `GET /quotes`; E2E do painel.

## Comments
- 09/11/2026 (ticket 09): mínimo entregue — `classifyFreshness` (domínio, 17 casos da spec 040/090 vistos vermelhos), `mark.dataQuality` no `GET /portfolio`, qualidade por extenso e aviso de desatualizado na Início. **Falta aqui:** painel Transparência, `GET /quotes`, BBDC3F na UI, “NÃO INFORMADO”, `out_of_order`/`provider_inconsistency`, e decidir a idade da brapi pela PoC R-03 (o `regularMarketTime` parece ser horário de atualização).
