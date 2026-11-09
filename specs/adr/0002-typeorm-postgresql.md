# ADR-0002 — TypeORM + PostgreSQL como única persistência

- **Status:** Aceito (decisão mandatória do investidor; não reabrir).
- **Data:** 09/11/2026

## Decisão
- **PostgreSQL** é o alvo em todos os ambientes persistentes; em desenvolvimento roda via Docker Compose.
- **TypeORM** é o **único** ORM. **Prisma (Client, Schema, Migrate) é proibido**, inclusive como dependência transitiva de ferramentas de scaffold.
- `DataSource` explícito, `synchronize: false` em qualquer ambiente persistente (dev incluso); migrations versionadas em `apps/api/src/infrastructure/database/migrations`, geradas e **revisadas manualmente**.
- Entidades e repositórios TypeORM vivem **somente** em `infrastructure`. `packages/domain` não importa TypeORM nem decorators; o mapeamento é feito por mappers.
- Transações explícitas (`dataSource.transaction`) em casos de uso que escrevem em mais de uma tabela (ex.: transação de carteira + `cash_ledger` + `audit_logs`; avaliação de alerta + `alert_events` + outbox).
- Dinheiro: colunas `NUMERIC` (preço `NUMERIC(14,4)`, totais `NUMERIC(14,2)`), lidas como `string` (transformer) e convertidas para `Decimal` (decimal.js) no mapper. Nunca `float`/`real`.
- Timestamps: `timestamptz`, sempre em UTC no banco.
- Idempotência e deduplicação por **índices únicos** (ex.: `quote_snapshots(symbol, source, market_timestamp)`, `alert_events(dedup_key)`).
- Locks de job: `pg_try_advisory_lock` (sem Redis no MVP).
- Testes de integração: PostgreSQL descartável (Docker) com migrations aplicadas do zero e rollback testado; `synchronize: true` permitido **apenas** nesse banco efêmero, se útil.

## Emenda 1 — 09/11/2026 (ticket 04, code-review)
- A camada de infraestrutura de banco é o **pacote `packages/database`** (compartilhado por API e worker), não `apps/api/src/infrastructure/database`. Migrations ficam em `packages/database/src/migrations`.
- O pacote **não exporta nada do TypeORM**: expõe a fachada `Database` (`ping`, `lastHeartbeatAt`, `recordHeartbeat`, `close`) e `prepareTestDatabase` (recusa qualquer banco que não seja `bbdc_test`). O ESLint barra `typeorm`/`pg` fora do pacote.
- Mapeamento com `EntitySchema`, sem decorators (ver ADR-0008).

## Alternativas consideradas
SQLite (só com ADR mostrando ganho relevante; não há), Drizzle/Kysely (fora da decisão do investidor), Prisma (proibido).

## Consequências
- Versão do TypeORM fixada no `package.json` na Fase 2 após checagem de compatibilidade com Node 22 LTS (instalado: v22.13.0).
- Revisões de código rejeitam qualquer import de `typeorm` fora de `infrastructure`.
