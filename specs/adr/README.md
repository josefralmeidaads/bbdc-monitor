# ADRs — Architecture Decision Records

Formato: Contexto → Opções → Decisão → Consequências → Critérios de revisão. Status: `Proposto` | `Aceito` | `Substituído por NNNN`.

**Status** = o que o arquivo do ADR declara. **Situação atual** = mudanças posteriores registradas no próprio ADR, em outro ADR ou em ticket. Reconciliado em 12/11/2026 (ETAPA 2 do [protocolo de revisão](../../docs/agents/review-protocol.md)). Na ETAPA 2.1, com aprovação do investidor, só as linhas de status do ADR-0006 e do ADR-0010 mudaram nos próprios arquivos, e o texto anterior ficou como histórico. Decisões em vigor, com evidência: [registro de decisões protegidas](../review/locked-decisions.md).

| ADR | Título | Status | Situação atual |
|---|---|---|---|
| [0001](0001-react-preact.md) | React como baseline; Preact/compat só com prova | Aceito (baseline) / Experimento adiado | Recharts para o gráfico de **preço** substituído em parte pelo ADR-0011 (10/11/2026) |
| [0002](0002-typeorm-postgresql.md) | TypeORM + PostgreSQL (Prisma proibido) | Aceito (decisão mandatória) | Em vigor (LD-001) |
| [0003](0003-fetch-sse-websocket.md) | fetch + TanStack Query no MVP; SSE depois; WebSocket rejeitado | Proposto | Benchmark (ticket 27) pendente |
| [0004](0004-web-push-vapid.md) | Web Push padrão com VAPID (`web-push`) | Proposto | Homologação manual (A-07) pendente |
| [0005](0005-market-data-provider.md) | Provedores do MVP: brapi Gratuito + B3 COTAHIST + entrada manual | Proposto | **brapi removida em 10/11/2026** (“Atualização 10/11/2026” no próprio ADR; ADR-0010; ticket 09 `wontfix`). COTAHIST e entrada manual seguem válidos |
| [ADR-market-data-provenance](ADR-market-data-provenance.md) | Proveniência e frescor obrigatórios em toda cotação (ADR-0006) | Aceito | Formalizado pelo investidor em 12/11/2026 (LD-043; era Proposto desde 09/11/2026). Regras e adendo de 10/11/2026 sem alteração; em vigor como LD-013 |
| [0007](0007-news-sources.md) | Notícias: CVM Dados Abertos IPE + entrada manual | Proposto | — |
| [0008](0008-toolchain-and-env.md) | TS 6.0, TypeORM 1.x com EntitySchema, env com Node nativo + Zod | Aceito | Em vigor |
| [0009](0009-web-ui-foundation.md) | React Router 7, design system em `packages/ui` (preset Tailwind 4), E2E Playwright com Chrome local | Aceito | Adendo 10/11/2026: shadcn/ui + Radix |
| [0010](0010-mt5-realtime-via-broker.md) | Cotação em segundos via MetaTrader 5 da corretora do investidor (ponte local 127.0.0.1, só leitura) | Aceito | **MT5 = fonte padrão, brapi removida** e **leitura a cada 2 s** (seções de 10/11/2026; `REALTIME_TICK_MS`/`BARS_TICK_MS = 2_000` no worker desde `bbc4a48`); conta XP logada só no terminal MT5 (09/11/2026, substitui a conta Clear); ligação feita (ticket 34 `done` 10/11/2026). Status do arquivo atualizado em 12/11/2026 com a linha original preservada como histórico (LD-044) |
| [0011](0011-price-chart-mt5-bars.md) | Gráfico de preço: candles do MT5 gravados pelo worker, lightweight-charts | Aceito | Recharts só para gráficos não financeiros; adendo 10/11/2026 (ticket 40) |
| [0012](0012-login-and-session.md) | Login single-user: Argon2id, sessão opaca, CSRF sincronizador, celular servindo o build | Aceito | Em vigor |

Toda divergência de um ADR deve ser explicitada no PR/ticket (“contradiz ADR-000X porque…”).
