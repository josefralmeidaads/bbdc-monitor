# 04: Esqueleto executável

**What to build:** com Docker ativo, `pnpm dev` sobe web, api e worker; a tela “Status” do web mostra o `/api/v1/health` com o estado do PostgreSQL. Com o banco desligado, o terminal mostra uma mensagem clara e o health retorna 503.

**Blocked by:** gate da Fase 1 (01 aprovado)

**Status:** in-progress

- **Alias:** F-01 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-01-foundation](../EPIC-01-foundation.md)

**Áreas:** raiz do monorepo, apps web/api/worker, pacotes config/contracts/domain/testing, infra Docker, primeira migration TypeORM.
**CA:**
- [ ] `pnpm install` + `pnpm db:up` + `pnpm db:migrate` + `pnpm dev` funcionam em Windows (máquina real) e estão documentados para macOS/Linux.
- [ ] `synchronize: false`; migration inicial aplicada e revertida (`db:revert`) com sucesso.
- [ ] Nenhuma dependência Prisma (`pnpm why prisma` vazio).
- [ ] `pnpm lint`, `typecheck` e `test` rodam (com pelo menos um teste real).
**Testes:** integração do `/health` (200 com DB, 503 sem DB).

## Comments
- 09/11/2026: implementado e verificado **sem banco**: `pnpm install`, `pnpm typecheck` (6/6), `pnpm lint` (0 problemas; regras ADR-0002 verificadas com arquivo-sonda), `pnpm build` (web), teste de integração “health 503 com banco inacessível” verde + mutação detectada. **Pendente (bloqueado pela virtualização do Windows):** `pnpm db:up`, migration aplicada/revertida, testes de integração com banco real (200 e heartbeat) e `pnpm dev` ponta a ponta. Investidor vai rodar `wsl.exe --install --no-distribution` como Admin e reiniciar.
