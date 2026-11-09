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
        "name": "BRAPI",
        "plan": "FREE",
        "declaredDelaySeconds": 1800,
        "termsUrl": "https://brapi.dev/pricing"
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
      "source": { "name": "BRAPI", "plan": "FREE", "declaredDelaySeconds": 1800, "termsUrl": "https://brapi.dev/pricing" }
    }
  ],
  "marketStatus": "ABERTO",
  "servedAt": "2026-11-09T14:25:20.000Z"
}
```

## Exemplo — `GET /portfolio`
```json
{
  "holdings": [{
    "symbol": "BBDC3", "quantity": 40, "actualTotalCost": "508.40", "averageCost": "12.71",
    "markPrice": "13.28", "markQuoteId": "qs_01J...", "marketValue": "531.20",
    "grossPnl": "22.80", "grossPnlPct": "4.48",
    "dayResult": "10.00", "dayResultPct": "1.92", "dayResultPctBasis": "PREVIOUS_CLOSE_VALUE"
  }],
  "cash": { "unappliedBalance": "491.60", "budget": "1000.00", "reconciledAt": "2026-11-09T12:00:00.000Z" },
  "concentration": [{ "symbol": "BBDC3", "pctOfInvested": "100.00" }],
  "recommendation": {
    "label": "MANTER", "ruleId": "default-hold", "planVersion": 1, "basis": "CLOSE",
    "explanation": "Nenhuma condição do plano exige ação.",
    "confidence": "MEDIA", "limitations": ["Cotação atrasada ~30 min"],
    "suggestedManualAction": "Revisar após o fechamento.", "evaluatedAt": "2026-11-09T21:30:00.000Z"
  },
  "disclaimer": "Apoio à decisão. Não é recomendação profissional nem ordem de negociação."
}
```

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
