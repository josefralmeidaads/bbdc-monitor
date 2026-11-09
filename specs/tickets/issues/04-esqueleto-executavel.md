# 04: Esqueleto executável

**What to build:** com Docker ativo, `pnpm dev` sobe web, api e worker; a tela “Status” do web mostra o `/api/v1/health` com o estado do PostgreSQL. Com o banco desligado, o terminal mostra uma mensagem clara e o health retorna 503.

**Blocked by:** gate da Fase 1 (01 aprovado)

**Status:** done

- **Alias:** F-01 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-01-foundation](../EPIC-01-foundation.md)

**Áreas:** raiz do monorepo, apps web/api/worker, pacotes config/contracts/database (domain e testing adiados para os tickets 06/26: criar vazios seria generalidade especulativa), infra Docker, primeira migration TypeORM.
**CA:**
- [x] `pnpm install` + `pnpm db:up` + `pnpm db:migrate` + `pnpm dev` funcionam em Windows (máquina real) e estão documentados para macOS/Linux.
- [x] `synchronize: false`; migration inicial aplicada e revertida (`db:revert`) com sucesso.
- [x] Nenhuma dependência Prisma (`pnpm why prisma` vazio).
- [x] `pnpm lint`, `typecheck` e `test` rodam (com pelo menos um teste real).
**Testes:** integração do `/health` (200 com DB, 503 sem DB).

## Comments
- 09/11/2026: implementado e verificado **sem banco**: `pnpm install`, `pnpm typecheck` (6/6), `pnpm lint` (0 problemas; regras ADR-0002 verificadas com arquivo-sonda), `pnpm build` (web), teste de integração “health 503 com banco inacessível” verde + mutação detectada. **Pendente (bloqueado pela virtualização do Windows):** `pnpm db:up`, migration aplicada/revertida, testes de integração com banco real (200 e heartbeat) e `pnpm dev` ponta a ponta. Investidor vai rodar `wsl.exe --install --no-distribution` como Admin e reiniciar.
- 09/11/2026 (tarde): **concluído** após habilitar a virtualização. Saídas reais: Postgres `postgres:17.11-alpine` healthy em 127.0.0.1:**5434** (5432/5433 de outros projetos); `db:migrate`→`db:revert`→`db:migrate` ok; `pnpm test` 3/3 (unit: `parseEnv`); `pnpm test:integration` 5/5 (health 200, heartbeat, 503 sem vazar URL, 404 `problem+json` com `correlationId`, cabeçalhos de segurança); `pnpm typecheck` 6/6; `pnpm lint` 0; `pnpm build` ok; `pnpm why prisma` vazio; `pnpm audit --prod` 0 vulnerabilidades; `pnpm dev` ponta a ponta (proxy Vite 200; queda e volta do banco → 503 → 200; logs JSON com `correlationId`). Evidência: [04-skeleton](../../evidence/04-skeleton/README.md).
- **code-review** (Standards + Spec, subagentes paralelos): achados corrigidos — fachada `Database` sem vazar TypeORM; env só via Zod (`testDatabaseEnvSchema`, `apiAddressEnvSchema`, Vite com `--configLoader runner`); pino no worker e `correlationId` na API; `problem+json` 404/500; CSP/Permissions-Policy; data `dd/MM/yyyy HH:mm`; imagem fixada; ADR-0002 emenda 1; specs 080/100 alinhadas. Mantidos por decisão: `scripts/evidence/*` (ferramenta de evidência exigida pela DoD), preflight que avisa em vez de abortar (ticket + briefing §10.5). **TDD:** health e handler de erros foram escritos antes de verem o vermelho (Docker fora); 4 mutações deliberadas foram detectadas pelos testes.
