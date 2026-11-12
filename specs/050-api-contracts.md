# 050 — Contratos de API

- Base: `/api/v1`. JSON UTF-8. OpenAPI 3.1 gerado a partir de schemas Zod (`packages/contracts`).
- Dinheiro/preço como **string decimal** (`"13.28"`); timestamps ISO-8601 UTC (`"2026-11-09T14:10:00.000Z"`).
- Erros: `application/problem+json` (RFC 9457) com `type`, `title`, `status`, `detail`, `correlationId`.
- Auth: cookie de sessão `HttpOnly; Secure; SameSite=Strict` (exceto `GET /health`). Mutations exigem header CSRF.
- Cabeçalho `x-correlation-id` em todas as respostas.

## Endpoints

| Método | Rota | Descrição | Respostas |
|---|---|---|---|
| GET | `/health` | Liveness + DB + último job | 200, 503 |
| GET | `/portfolio` | Posição, custo, P&L, saldo, recomendação | 200 |
| GET | `/quotes?symbols=BBDC3,BBDC3F` | Última cotação elegível por símbolo + frescor | 200, 400 |
| GET | `/quotes/history?symbol=BBDC3&range=1M` | Série para gráfico | 200, 400 |
| GET | `/alerts?status=&cursor=&limit=` | Eventos de alerta paginados (cursor) | 200 |
| PATCH | `/alerts/{id}` | `{ "acknowledged": true }` ou `{ "muted": true }` (idempotente) | 200, 404, 409 |
| GET | `/plan` | Plano vigente + versão | 200 |
| PUT | `/plan` | Substitui plano ⇒ nova versão (exige `If-Match: <planVersion>`) | 200, 409, 412, 422 |
| GET | `/news?cursor=&limit=` | Notícias com proveniência | 200 |
| PATCH | `/news/{id}` | Classificação manual (`material: true`) | 200, 404 |
| GET | `/transactions?cursor=&limit=` | Histórico completo (com estornados), do mais novo ao mais antigo; `cursor` = id do último item | 200, 400 |
| POST | `/transactions/preview` | Conferência: antes/depois da posição e do caixa, **sem gravar** (ticket 11) | 200, 400, 422 |
| POST | `/transactions` | Novo lançamento (header `Idempotency-Key` obrigatório) | 201, 400, 409, 422 |
| POST | `/transactions/{id}/reversal` | Estorno (`{ "reason" }` obrigatório) | 201, 400, 404, 409, 422 |
| GET | `/cash-ledger` | Livro de caixa com os vínculos (lançamento/estorno) | 200 |
| GET | `/audit-logs?limit=` | Trilha de auditoria, do mais novo ao mais antigo | 200, 400 |
| GET/PATCH | `/settings` | Preferências (merge parcial) | 200, 422 |
| POST | `/push-subscriptions` | Registra subscription (upsert por endpoint) | 201, 200 |
| DELETE | `/push-subscriptions/{id}` | Remove; repetido ⇒ 204 | 204 |
| POST | `/notifications/test` | Push de teste (somente dev/admin) | 202, 403 |
| GET | `/events` | SSE (opcional, Fase 4 — ADR-0003) | 200 `text/event-stream` |

Nenhum endpoint de ordem de corretora. `PUT /plan` é o único PUT (substituição de documento versionado), não artificial.

## Exemplo — `GET /quotes?symbols=BBDC3,BBDC3F`
```json
{
  "data": [
    {
      "id": "qs_01J...",
      "symbol": "BBDC3",
      "market": "LOTE_PADRAO",
      "price": "13.28",
      "previousClose": "13.03",
      "currency": "BRL",
      "priceType": "LAST_TRADE",
      "marketTimestamp": "2026-11-09T14:00:00.000Z",
      "timestampSemantics": "UNKNOWN",
      "providerTimestamp": null,
      "receivedAt": "2026-11-09T14:25:03.120Z",
      "quoteDelaySeconds": 1503,
      "quoteAgeSeconds": 1520,
      "dataQuality": "ATRASADO",
      "isRealtimeVerified": false,
      "outOfOrder": false,
      "source": {
        "name": "MT5",
        "plan": "CORRETORA",
        "declaredDelaySeconds": null,
        "termsUrl": null
      }
    },
    {
      "id": null,
      "symbol": "BBDC3F",
      "market": "FRACIONARIO",
      "price": null,
      "marketTimestamp": null,
      "dataQuality": "INDISPONIVEL",
      "reason": "NO_RECENT_TRADES",
      "isRealtimeVerified": false,
      "source": { "name": "MT5", "plan": "CORRETORA", "declaredDelaySeconds": null, "termsUrl": null }
    }
  ],
  "marketStatus": "ABERTO",
  "servedAt": "2026-11-09T14:25:20.000Z"
}
```

## Exemplo — `GET /portfolio`
Fonte da verdade: `packages/contracts/src/portfolio.ts` (`portfolioResponseSchema`). Formato entregue no ticket 06 — cotação manual 13,42 (DR-19 estendida):
```json
{
  "holdings": [{
    "symbol": "BBDC3", "quantity": 40, "actualTotalCost": "508.40", "averageCost": "12.71",
    "mark": {
      "quoteId": "0f8e5a52-6c1d-4f7e-9a40-2b9d3c1e7a11",
      "price": "13.42",
      "marketTimestamp": "2026-11-09T19:39:00.000Z",
      "receivedAt": "2026-11-09T19:40:12.000Z",
      "quoteAgeSeconds": 360,
      "dataQuality": "ATRASADO",
      "isRealtimeVerified": false,
      "source": { "name": "MANUAL", "plan": null, "declaredDelaySeconds": null, "termsUrl": null }
    },
    "marketValue": "536.80", "grossPnl": "28.40", "grossPnlPct": "5.59"
  }],
  "cash": { "unappliedBalance": "486.56", "budget": "1000.00", "reconciledAt": "2026-11-09T16:02:00.000Z" },
  "recommendation": null,
  "disclaimer": "Apoio à decisão. Não é recomendação profissional nem ordem de negociação.",
  "servedAt": "2026-11-09T19:45:00.000Z"
}
```
- `mark.price` é o `latestEligiblePrice` (GLOSSARY): BBDC3 lote padrão, o mais recente por `marketTimestamp`. `quoteAgeSeconds = servedAt − marketTimestamp`; `isRealtimeVerified` é sempre `false` no MVP (ADR-0006).
- `recommendation: null` ⇒ **plano ainda não avaliado** (faixas DR-08..10 chegam no ticket 14).
- **Sem cotação elegível:** `mark`, `marketValue`, `grossPnl` e `grossPnlPct` = `null` (UI mostra “—”) e `recommendation = { "label": "DADOS_INSUFICIENTES", "explanation": "Sem cotação válida de BBDC3. Nenhum preço é estimado ou inventado.", "evaluatedAt": "…" }`.
- `mark.dataQuality` = `classifyFreshness` no momento da resposta (calendário B3, ticket 09). A fonte `FAKE` só marca a posição com `ALLOW_FAKE_QUOTES=true` (dev/teste); `BRAPI` (histórico) nunca marca.
- `GET /health` traz `checks.quotes.realtime` (estado do MT5: `status`, `at`, `message` em pt-BR; `null` = nenhuma leitura ainda); MT5 fora é aviso e não deixa o status `degraded`. `checks.quotes.lastCollection` (brapi) foi removido em 10/11/2026.
- **`holdings[].day`** (ticket 36, 10/11/2026; **DR-07 v2** desde 11/11/2026): `{ sessionDate, quantity, reference, dayResult, dayPct }` ou `null` — resultado do dia pelo mesmo preço que marca a posição: valor agora − (quantidade na abertura × fechamento anterior) − compras do pregão (custo pago) + vendas do pregão (líquido). `quantity` = quantidade **atual**; `reference` = referência do dia (o preço que zera o resultado; **não** é o preço médio); `dayPct` sobre o capital do dia (abertura + compras). Fechamento anterior = última barra M1 do lote padrão antes do pregão da cotação. `null` sem cotação elegível, sem fechamento anterior (com ações na abertura) ou sem posição — nunca zero inventado. Ex.: 40 ações, 13,27 contra 13,42 ⇒ `{"sessionDate":"2026-11-10","quantity":40,"reference":"13.42","dayResult":"-6.00","dayPct":"-1.12"}`; 11/11 com a compra de 35 a 13,54 e preço 13,42 ⇒ 75 × 13,42 − 40 × 13,31 − 473,90 = `{"sessionDate":"2026-11-11","quantity":75,"reference":"13.42","dayResult":"0.20","dayPct":"0.02"}`.
- **`holdings[].realizedPnl`** e **`holdings[].incomeReceived`** (ticket 11, 11/11/2026): R$ com 2 casas, calculados pelo livro efetivo (estornos fora): P&L realizado das vendas (DR-05) e proventos líquidos (DR-17), **separados** do `grossPnl`. Hoje `"0.00"` (sem vendas nem proventos); nenhuma tela os mostra ainda — entram nos cenários (ticket 13) e no Histórico.
- **Planejado (não existe ainda):** `dayResultPctBasis` e cenários (ticket 13); `concentration`; e na `recommendation` os campos `ruleId`, `planVersion`, `basis`, `confidence`, `limitations`, `suggestedManualAction` (ticket 14). Entram no schema Zod quando implementados.

## Exemplo — `POST /transactions` (contrato real, ticket 11: `packages/contracts/src/transactions.ts`)
```http
POST /api/v1/transactions
Idempotency-Key: 7d4c0e2a-...
x-csrf-token: <token da sessão>
Content-Type: application/json

{ "type": "SELL", "market": "FRACIONARIO", "quantity": 10, "unitPrice": "14.20", "fees": "0.00",
  "totalAmount": "142.00", "tradeDate": "2026-12-01", "executedAt": null, "note": "venda parcial manual na XP" }
```
- O símbolo é sempre `BBDC3` (o servidor completa; `executionSymbol` = `BBDC3F` no fracionário). `totalAmount`: compra = custo total efetivo; venda/proventos = líquido; eventos = `"0.00"`. Com `unitPrice`, o total precisa fechar com `quantidade × preço ± taxas` (422 diz o esperado). `executedAt` precisa ser do pregão `tradeDate` (São Paulo); pregão no futuro ⇒ 422.
- `201` ⇒ `{ "before": {…}, "after": { "quantity": 30, "actualTotalCost": "381.30", "averageCost": "12.71", "realizedPnl": "14.90", … }, "realizedPnl": "14.90", "cashEffect": "142.00", "cashBefore": "…", "cashAfter": "…", "transaction": { "id": "…", … } }` (142,00 − 10 × 12,71 = 14,90).
- `422` ⇒ venda/grupamento maior que a posição, total que não fecha, pregão no futuro. `409` ⇒ mesma `Idempotency-Key` com corpo diferente (decidido antes das regras); mesmo corpo ⇒ mesma resposta (lida da auditoria). `/preview` aceita o mesmo corpo e devolve o mesmo antes/depois sem gravar.

## Testes de contrato
Zod como fonte da verdade + testes de resposta via Fastify `inject`. Pact somente se web e API forem versionados de forma independente (não é o caso no MVP).

## `GET /bars` — `quote.session` (ticket 40, 10/11/2026)
`quote` ganhou `session: { date, open, high, low, close }`: resumo do **pregão inteiro** da própria série (agregação 1D das barras M1 gravadas), também com `since`. `quote.previousClose` é sempre o do **lote padrão** (preço de referência da B3), inclusive para `symbol=BBDC3F`. Ex. (10/11): `{"date":"2026-11-10","open":"13.48","high":"13.63","low":"13.18","close":"13.31"}`, `previousClose` `"13.42"`, `changePct` `"-0.82"`.

## `GET /bars` — `position` (tickets 35 e 11, DR-07 v2)
`position: { quantity, reference, dayResult, dayPct, sessionDate } | null` — linha da posição do gráfico, **igual nas duas séries** e sempre pelo último candle do **lote padrão** (nunca pelo preço do fracionário; ADR-0006 §4). Mesma regra de `holdings[].day`. `sessionDate` = pregão desse resultado: antes do 1º negócio do dia é o anterior e o chip mostra a data (“75 C · 11/11 −R$ 9,55”, decisão de 12/11/2026). No BBDC3F pode diferir de `quote.session.date` (o fracionário pode negociar antes: 11/11, 10:02 × 10:08) — a tela usa `position.sessionDate`.

## `GET /bars` — volume do dia (ticket 42, 10/11/2026)
`quote.session` ganhou `volume` (ações do pregão, inteiro em string; soma das barras M1, igual ao `session_volume` do MT5) e `turnoverEstimate` (R$ com 2 casas, **estimado**: Σ ações × fechamento de cada minuto; a tela sempre mostra “≈”). Ex. (10/11, BBDC3): `"volume":"6720500"`, `"turnoverEstimate":"89517418.00"` (corretora: 89,51M). `session.previousClose` = fechamento anterior real do pregão; `quote.previousClose`/`changePct` viram às **21:50** de SP para o fechamento do dia do lote padrão (0,00%), como a corretora. `session.deals` = negócios do pregão (`session_deals` do MT5, tabela `session_stats`), string inteira ou `null`.
