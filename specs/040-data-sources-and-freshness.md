# 040 — Fontes de dados e frescor

- **ADRs:** [0005](adr/0005-market-data-provider.md), [0006 provenance](adr/ADR-market-data-provenance.md)
- **Pesquisa:** [xp-quote-latency-investigation](research/xp-quote-latency-investigation.md)

## Pipeline
`provedor → normalização (Zod) → validação (preço > 0, timestamp plausível) → persistência de snapshot (unique) → classificação de frescor → avaliação de regras → dedup transacional → outbox → push → registro de entrega`. Notificações **nunca** são enviadas dentro da transação de banco.

## Calendário B3 (configuração versionada)
- `packages/domain/src/b3-calendar.ts` (`B3_CALENDAR`, versionado no código e testado): feriados por ano (2026 com texto literal da B3), pregões especiais, grades com vigência. Ano sem feriados cadastrados ou data fora de grade ⇒ **não configurado**: o worker não coleta e o `/health` avisa (decisão do investidor, 09/11/2026). 2027 ainda não publicado pela B3.
- Grade vigente desde 03/11/2026 (FATO-DOC, nota oficial B3 e Ofício Circular 050/2026-VNC): pré-abertura 09h45–10h00, negociação 10h00–17h55, call de fechamento 17h55–18h00; o fracionário segue a mesma grade. Data de término (14/03/2027) só em fonte secundária ⇒ `validTo` provisório. A grade anterior (horário de verão dos EUA) é outra entrada com vigência.
- `marketStatus`: `PRE_ABERTURA` | `ABERTO` | `CALL_FECHAMENTO` | `FECHADO` | `SEM_PREGAO` (fim de semana/feriado).

## Classificação de frescor (`DataQuality`)

Entradas: `marketTimestamp`, `declaredDelaySeconds` da fonte, `marketStatus`, `now`, último pregão encerrado.

| Ordem | Condição | Estado |
|---|---|---|
| 1 | Preço nulo/≤ 0, payload inválido, ou `marketTimestamp` > `now + 60 s` | `INDISPONIVEL` (rejeitado) |
| 2 | `marketTimestamp` ausente | `INDISPONIVEL` (exibe valor só no painel Transparência como “não utilizável”) |
| 3 | Contrato de tempo real registrado **e** `quoteAge ≤ 5 s` | `AO_VIVO_VERIFICADO` (inalcançável no MVP) |
| 4 | Mercado não aberto **e** `marketTimestamp` ≥ início do último call de fechamento do último pregão | `ULTIMO_FECHAMENTO` |
| 5 | Mercado aberto **e** `quoteAge ≤ declaredDelay + tolerância` (tolerância = max(10 min, 0,5 × declaredDelay)) | `ATRASADO` |
| 6 | Demais casos (inclui fallback após erro do provedor, BBDC3F sem negócios recentes) | `DESATUALIZADO` |

Exemplos (brapi Gratuito, declaredDelay = 30 min ⇒ tolerância 15 min ⇒ limite 45 min):
- 11h25, `marketTimestamp` 11h00 ⇒ idade 25 min ⇒ `ATRASADO`.
- 11h25, `marketTimestamp` 10h20 ⇒ 65 min ⇒ `DESATUALIZADO`.
- 19h00, `marketTimestamp` 17h59 do mesmo pregão ⇒ `ULTIMO_FECHAMENTO`.
- Sábado, `marketTimestamp` sexta 17h58 ⇒ `ULTIMO_FECHAMENTO`.
- Feed de 15 min recebido agora com `marketTimestamp` = agora − 15 min ⇒ `ATRASADO` (não “ao vivo”).

## Regras de ordenação e duplicidade
- Unique `(symbol, market, source, market_timestamp)`; repetição ⇒ no-op idempotente.
- Snapshot com `marketTimestamp` menor que o último aceito ⇒ persistido com `out_of_order = true`, ignorado para o preço elegível.
- Mudança de preço com o mesmo `marketTimestamp` ⇒ registrar `provider_inconsistency` e manter o primeiro.

## Erros do provedor
| Erro | Ação |
|---|---|
| 429 | Respeitar `Retry-After`; backoff exponencial + jitter; registrar em `provider_status`. |
| Timeout (5 s) / 5xx | Até 3 tentativas com backoff; depois fallback `DESATUALIZADO`. |
| 401/403 | Parar a coleta, alerta de sistema (não financeiro). |
| Payload inválido | Rejeitar, registrar amostra sanitizada. |

## Orçamento de cota (brapi Gratuito)
Ver ADR-0005. Coleta a cada 15 min durante `ABERTO`/`CALL_FECHAMENTO` (32 janelas) + 1 pós-fechamento a partir das 18h45 (o dado da brapi tem ~30 min); zero coletas em `SEM_PREGAO`. 33 × 2 ativos × 22 pregões ≈ 1.452 req/mês (≈ 9,7%). Endpoint v2 `GET /api/v2/stocks/quote?symbols=<1 ativo>`, uma requisição por vez (limite do Gratuito), token só no header `Authorization: Bearer`. Semântica de `regularMarketTime`: ver [R-03](research/2026-11-09-r03-brapi-poc.md).

## COTAHIST (oficial)
Importação diária pós-pregão do arquivo diário (`COTAHIST_DDDMMAAAA.ZIP`; tentativas a partir das 21h00 de D até 08h00 de D+1 — ver [R-01](research/2026-11-09-r01-cotahist-and-b3-schedule.md)), filtrando BBDC3 (`CODBDI 02`, `TPMERC 010`) e BBDC3F (`CODBDI 96`, `TPMERC 020`) — códigos confirmados no layout oficial. Fechamento oficial de 06/11/2026: BBDC3 13,03; BBDC3F 13,04 (a brapi exibia 13,06). Gera `ULTIMO_FECHAMENTO` com `source = B3_COTAHIST`, `timestampSemantics = SESSION_CLOSE`. Prevalece sobre o fechamento do provedor em caso de divergência; divergência > R$ 0,01 é registrada.

## Entrada manual
`source = MANUAL`, `marketTimestamp` = horário informado pelo usuário (obrigatório), `declaredDelaySeconds = null`, `dataQuality` calculada normalmente; selo “Manual”.
