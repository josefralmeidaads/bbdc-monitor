# ADRs — Architecture Decision Records

Formato: Contexto → Opções → Decisão → Consequências → Critérios de revisão. Status: `Proposto` | `Aceito` | `Substituído por NNNN`.

| ADR | Título | Status |
|---|---|---|
| [0001](0001-react-preact.md) | React como baseline; Preact/compat só com prova | Aceito (baseline) / Experimento adiado |
| [0002](0002-typeorm-postgresql.md) | TypeORM + PostgreSQL (Prisma proibido) | Aceito (decisão mandatória) |
| [0003](0003-fetch-sse-websocket.md) | fetch + TanStack Query no MVP; SSE depois; WebSocket rejeitado | Proposto |
| [0004](0004-web-push-vapid.md) | Web Push padrão com VAPID (`web-push`) | Proposto |
| [0005](0005-market-data-provider.md) | brapi Gratuito + B3 COTAHIST + entrada manual | Proposto |
| [ADR-market-data-provenance](ADR-market-data-provenance.md) | Proveniência e frescor obrigatórios em toda cotação (ADR-0006) | Proposto |
| [0007](0007-news-sources.md) | Notícias: CVM Dados Abertos IPE + entrada manual | Proposto |
| [0008](0008-toolchain-and-env.md) | TS 6.0, TypeORM 1.x com EntitySchema, env com Node nativo + Zod | Aceito |
| [0009](0009-web-ui-foundation.md) | React Router 7, design system em `packages/ui` (preset Tailwind 4), E2E Playwright com Chrome local | Aceito |
| [0010](0010-mt5-realtime-via-broker.md) | Cotação em segundos via MetaTrader 5 da corretora (não XP), ponte local 127.0.0.1, brapi como reserva | Aceito (ligação pendente) |
| [0011](0011-price-chart-mt5-bars.md) | Gráfico de preço: candles do MT5 gravados pelo worker, lightweight-charts | Aceito |
| [0012](0012-login-and-session.md) | Login single-user: Argon2id, sessão opaca, CSRF sincronizador, celular servindo o build | Aceito |

Toda divergência de um ADR deve ser explicitada no PR/ticket (“contradiz ADR-000X porque…”).
