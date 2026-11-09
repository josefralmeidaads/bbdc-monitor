# EPIC-01 — Foundation

Objetivo: onboarding reproduzível (`pnpm install && pnpm dev`) com banco, healthcheck, qualidade e evidência. Requisitos: RNF-07, RNF-09, RNF-10; critérios de aceite finais 1 e 8.

## 04 · Esqueleto executável (F-01) — P0 · 5 pts
**Entrega:** com Docker ativo, `pnpm dev` sobe web, api e worker; a tela “Status” do web mostra o `/api/v1/health` com o estado do PostgreSQL. Com o banco desligado, o terminal mostra uma mensagem clara e o health retorna 503.
**Bloqueado por:** gate da Fase 1 (01 aprovado).
**Áreas:** raiz do monorepo, apps web/api/worker, pacotes config/contracts/domain/testing, infra Docker, primeira migration TypeORM.
**CA:**
- [ ] `pnpm install` + `pnpm db:up` + `pnpm db:migrate` + `pnpm dev` funcionam em Windows (máquina real) e estão documentados para macOS/Linux.
- [ ] `synchronize: false`; migration inicial aplicada e revertida (`db:revert`) com sucesso.
- [ ] Nenhuma dependência Prisma (`pnpm why prisma` vazio).
- [ ] `pnpm lint`, `typecheck` e `test` rodam (com pelo menos um teste real).
**Testes:** integração do `/health` (200 com DB, 503 sem DB).

## 26 · Harness E2E + evidência sanitizada (F-02) — P0 · 3 pts
**Entrega:** `pnpm test:e2e` roda smoke em desktop e mobile e salva trace, screenshots e HAR sanitizado em `specs/evidence/e2e/`.
**Bloqueado por:** 06.
**CA:**
- [ ] Sanitizador remove `Authorization`, `Cookie`, `Set-Cookie`, CSRF, chaves push e PII (teste unitário com fixture “suja”).
- [ ] axe roda em cada página do smoke.
**Testes:** unit do sanitizador; E2E smoke.

## 28 · Lighthouse CI e budgets (F-03) — P1 · 2 pts
**Entrega:** relatório Lighthouse por build com budgets RNF-03; falha se excedido.
**Bloqueado por:** 20.
**CA:**
- [ ] JS inicial ≤ 170 KB gzip; LCP ≤ 2,5 s; CLS < 0,1 (perfil lento).
