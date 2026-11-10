# ADR-0005 — Provedores de cotação do MVP

- **Status:** Proposto (depende da PoC R-03 e da verificação R-01).
- **Data:** 09/11/2026
- **Base:** [investigação](../research/xp-quote-latency-investigation.md) §3.3.

## Matriz de decisão (BBDC3 / BBDC3F)

| Critério | brapi Gratuito | brapi Startup | B3 COTAHIST (oficial) | HG Brasil | Twelve Data | Entrada manual | XP |
|---|---|---|---|---|---|---|---|
| Cobertura BBDC3 / BBDC3F | Sim / Sim (listados) | Sim / Sim | Sim / Sim (fracionário `TPMERC 020`, a confirmar) | A confirmar | B3 só EOD no plano pago | Sim | — |
| Atraso declarado | ~30 min | ~15 min | Fim de dia | 15–45 min | EOD | Do usuário | — |
| Timestamp de mercado | `regularMarketTime` (semântica a validar) | idem | Data do pregão | A confirmar | Data | Informado pelo usuário | — |
| Histórico | 3 meses, `1d` | `1d` | Anos (OHLC + volume) | A confirmar | Pago | — | — |
| Limites | 15k req/mês, 1 ativo/req | 150k, 10 ativos | Download de arquivo | ~400 req/dia (fonte concorrente) | 800 req/dia | — | — |
| Custo | R$ 0 | R$ 99,99/mês (anual) | R$ 0 | A confirmar | Pago para B3 | R$ 0 | — |
| Termos | Página de termos 404 em 09/11/2026 | idem | EOD/D-1 distribuível sem custo (FAQ B3) | A confirmar | Comercial | — | **Sem API autorizada** |
| Risco de descontinuação | Médio | Médio | Baixo | Médio | Baixo | Nenhum | — |

## Decisão (MVP)
1. **Primário intradiário:** brapi Gratuito, token no servidor, rotulado `ATRASADO (~30 min)`. Orçamento de cota: coleta a cada 15 min durante a sessão (10h–18h) + 1 coleta pós-fechamento, 2 tickers ⇒ ~35 req/ticker/dia ⇒ ~1.550 req/mês (≈10% da cota). Coletar mais rápido que o refresh da fonte (30 min) não melhora o frescor.
2. **Fechamento oficial e reconciliação:** B3 COTAHIST diário (BBDC3 lote padrão e BBDC3F fracionário). Os gatilhos do plano usam **fechamento** como base (revisão diária pós-pregão).
3. **Fallback:** último snapshot persistido, rotulado `DESATUALIZADO`, e **entrada manual** rotulada `MANUAL` com horário informado pelo usuário.
4. **Rejeitados:** qualquer integração XP (sem API autorizada), Yahoo e scraping de portais (termos), Alpha Vantage (cobertura não confirmada).
5. **Upgrade** (brapi Startup/Pro ou distribuidor B3 licenciado) só com justificativa documentada: o plano de 3–6 meses não exige intraday.

## Interface
`MarketDataProvider.getQuotes(symbols) → Result<NormalizedQuote[], ProviderError>` com `ProviderError` tipado (`RATE_LIMITED{retryAfter}`, `TIMEOUT`, `UNAVAILABLE`, `INVALID_PAYLOAD`, `UNAUTHORIZED`). Adapters: `BrapiProvider`, `B3CotahistProvider`, `ManualQuoteProvider`, `FakeProvider` (testes/CI).

**Atualização 10/11/2026:** a brapi foi removida; o MT5 da corretora (ADR-0010) é a fonte padrão de intradiário. Ver ADR-0010, “MT5 como fonte padrão”.

## Consequências
CI usa apenas `FakeProvider`. O smoke contra a brapi real é manual e opcional, respeitando cota e termos.
