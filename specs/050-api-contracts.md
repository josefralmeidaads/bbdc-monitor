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
| GET | `/transactions?cursor=&limit=` | Livro de transações | 200 |
| POST | `/transactions` | Novo lançamento (header `Idempotency-Key` obrigatório) | 201, 409, 422 |
| POST | `/transactions/{id}/reversal` | Estorno | 201, 404, 409 |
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
- **`holdings[].day`** (ticket 36, 10/11/2026): `{ sessionDate, quantity, reference, dayResult, dayPct }` ou `null` — resultado do dia (DR-07) pelo mesmo preço que marca a posição; `reference` = fechamento (última barra M1 do lote padrão) do pregão anterior ao da cotação; `dayPct` sobre `quantity × reference`. `null` sem cotação elegível, sem fechamento anterior ou sem posição na abertura. Ex.: 13,27 contra 13,42 ⇒ `{"sessionDate":"2026-11-10","quantity":40,"reference":"13.42","dayResult":"-6.00","dayPct":"-1.12"}`.
- **Planejado (não existe ainda):** `dayResultPctBasis` e cenários (ticket 13); `concentration`; e na `recommendation` os campos `ruleId`, `planVersion`, `basis`, `confidence`, `limitations`, `suggestedManualAction` (ticket 14). Entram no schema Zod quando implementados.

## Exemplo — `POST /transactions`
```http
POST /api/v1/transactions
Idempotency-Key: 7d4c0e2a-...
Content-Type: application/json

{ "type": "SELL", "symbol": "BBDC3", "market": "FRACIONARIO", "quantity": 10,
  "netAmount": "142.00", "tradeDate": "2026-12-01", "note": "venda parcial manual na XP" }
```
`201` ⇒ `{ "id": "tx_...", "holdingAfter": { "quantity": 30, "averageCost": "12.71", "actualTotalCost": "381.30" }, "realizedPnl": "14.90" }` (142,00 − 10 × 12,71 = 14,90).
`422` ⇒ venda maior que a posição. `409` ⇒ mesma `Idempotency-Key` com payload diferente.

## Testes de contrato
Zod como fonte da verdade + testes de resposta via Fastify `inject`. Pact somente se web e API forem versionados de forma independente (não é o caso no MVP).

## `GET /bars` — `quote.session` (ticket 40, 10/11/2026)
`quote` ganhou `session: { date, open, high, low, close }`: resumo do **pregão inteiro** da própria série (agregação 1D das barras M1 gravadas), também com `since`. `quote.previousClose` é sempre o do **lote padrão** (preço de referência da B3), inclusive para `symbol=BBDC3F`. Ex. (10/11): `{"date":"2026-11-10","open":"13.48","high":"13.63","low":"13.18","close":"13.31"}`, `previousClose` `"13.42"`, `changePct` `"-0.82"`.

## `GET /bars` — volume do dia (ticket 42, 10/11/2026)
`quote.session` ganhou `volume` (ações do pregão, inteiro em string; soma das barras M1, igual ao `session_volume` do MT5) e `turnoverEstimate` (R$ com 2 casas, **estimado**: Σ ações × fechamento de cada minuto; a tela sempre mostra “≈”). Ex. (10/11, BBDC3): `"volume":"6720500"`, `"turnoverEstimate":"89517418.00"` (corretora: 89,51M). `session.previousClose` = fechamento anterior real do pregão; `quote.previousClose`/`changePct` viram às **21:50** de SP para o fechamento do dia do lote padrão (0,00%), como a corretora. `session.deals` = negócios do pregão (`session_deals` do MT5, tabela `session_stats`), string inteira ou `null`.
