# 09: Coleta brapi pelo worker

**What to build:** o worker coleta BBDC3 e BBDC3F a cada 15 min durante o pregão e 1× após o fechamento, persiste snapshots idempotentes e a UI passa a mostrar “brapi · Gratuito · ~30 min”.

**Blocked by:** 08 e aprovação do investidor para criar conta/token na brapi

**Status:** wontfix — cancelado em 10/11/2026 por decisão do investidor (MT5 = fonte padrão; brapi removida do código). Ver ADR-0010.

- **Alias:** M-03 / R-03 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md)

**CA:**
- [x] Token só no servidor; ausente ⇒ worker não coleta e o health avisa.
- [x] 429 respeita `Retry-After`; timeout/5xx ⇒ fallback `DESATUALIZADO`.
- [x] Dois workers simultâneos ⇒ um snapshot por `(symbol, market, source, marketTimestamp)`.
- [ ] (dia 1/5 em [R-03](../../research/2026-11-09-r03-brapi-poc.md)) Relatório PoC (5 pregões): comportamento de `regularMarketTime` (negócio × atualização) e `timestampSemantics` definido.
- [x] Consumo mensal projetado ≤ 25% da cota (≈ 9,7%: 33 coletas × 2 ativos × 22 pregões).
**Testes:** contrato do adapter com payloads gravados e sanitizados; integração com `FakeProvider` de erros; smoke real manual opcional.

## Comments
- 09/11/2026 (sessão 2, branch `ticket/09-brapi`): **código pronto e verde; o ticket fica aberto só pela PoC de 5 pregões (R-03).**
  - **Decisões do investidor (seleção):** codar já com o token fornecido (gravado só no `.env`, ignorado pelo Git; nunca em log, teste, evidência ou commit); data fora do calendário B3 ⇒ **parar e avisar** (2027 ainda não publicado pela B3).
  - **Entregue:** domínio `marketClock`/`lastClosedSession`/`collectionSlot` + `B3_CALENDAR` (feriados 2026 com texto literal da B3; grade 10h–17h55 + call até 18h, vigência 03/11/2026–14/03/2027 provisória) e `classifyFreshness` (mínimo do 07/08); `BrapiProvider` (v2, 1 ativo por requisição em sequência, Bearer só no header, timeout 5 s, 401/403/429/404/5xx tipados, Zod no payload); `QuoteCollector` (1 coleta por janela de 15 min + pós-fechamento às 18h45, 3 tentativas com backoff em timeout/5xx, pausa pelo `Retry-After`, parada no 401, aviso único de calendário/token); `job_runs` `quotes.brapi` ⇒ `/health` `checks.quotes.lastCollection`; `mark.dataQuality` no `GET /portfolio`; FAKE fora do preço elegível salvo `ALLOW_FAKE_QUOTES=true`; UI com selo “brapi · ~30 min”, “horário informado pela brapi”, qualidade por extenso, aviso de desatualizado e linha “Coleta de cotações”.
  - **TDD:** calendário (31), frescor (17), adapter (19, payloads reais gravados), coletor (10), config (2), integração da API (3) e E2E (3) vistos **vermelhos antes**; o teste de 2 workers simultâneos é de caracterização (o unique já existia no 06).
  - **Saídas reais:** `pnpm test` 187/187 · `test:integration` 21/21 · `test:e2e` 97 + 1 pulado · typecheck 10/10 · lint 0 · build ok (JS 403,6 kB / 125,8 kB gzip) · audit 0.
  - **Smoke real:** 2 requisições manuais (17:06) + 1 coleta do worker (janela 17:15: BBDC3 13,40, BBDC3F 13,42, 2 inseridos); token ausente do log (0 ocorrências).
  - **Adiado com motivo:** `out_of_order` e `provider_inconsistency` (spec 040) ⇒ ticket 07; erro no 2º ativo descarta o lote (porta tudo-ou-nada); grade anterior/2027 ⇒ ticket 08 quando a B3 publicar; `code-review` ao fechar o ticket (depois da PoC).
  - **Pesquisa “tempo real grátis” (pedido do investidor):** nenhuma API pública gratuita entrega B3 em tempo real; ver resposta da sessão e decisão registrada no handoff.
- 10/11/2026 (dia 2 da PoC): **a brapi Gratuita carimba horário recente em preço velho.** Às 10:00:41 devolveu BBDC3 13,42 com `regularMarketTime` 09:59:30 (sem negócio ainda); às 10:15:41 ainda 13,42 com 10:14:30, enquanto o mercado estava em 13,55–13,60 desde 10:03:58 (MT5 e Home Broker). `previousClose` veio 13,03 (fechamento de 06/11, não o de 09/11 = 13,42). Ou seja: o horário da brapi não é o do último negócio, e o atraso real do preço passou de 11 min. Risco no app: o preço elegível é o mais recente por `marketTimestamp`; hoje o MT5 venceu porque tinha negócio mais novo, mas com o MT5 fora do ar a brapi mostraria 13,42 como se fosse de ~1 min atrás. **Tratar no ticket 09** (ex.: não confiar no `regularMarketTime` da brapi para frescor/eleição; usar `receivedAt − atraso declarado` ou exigir mudança de preço).
- 10/11/2026: **cancelado.** O investidor decidiu usar o MT5 como fonte padrão sempre e tirar a brapi (seleção). Removidos: `BrapiProvider`, `QuoteCollector`, `collectionSlot`, fixtures `brapi/`, `BRAPI_TOKEN`, check `quotes.lastCollection` do `/health` e a linha “Coleta de cotações” da Início. Snapshots `BRAPI` antigos ficam no banco e nunca marcam a posição (teste de integração novo, visto vermelho antes). O token da brapi no `.env` do investidor deixou de ser lido; pode ser apagado e revogado em brapi.dev.
