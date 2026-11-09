# 100 — Deploy e operações

- **Status:** Desenvolvimento local apenas. **Nenhum deploy, domínio, VPS ou repositório remoto sem aprovação explícita.**

## Ambiente local (Fase 2)
- Pré-requisitos verificados nesta máquina em 09/11/2026: Node v22.13.0, pnpm 9.12.0, Docker 29.6.1, Docker Compose v5.3.0, Git 2.55.0. `psql` não instalado (não necessário: usar o container).
- `infra/docker-compose.yml`: `postgres:17` (versão a fixar), volume nomeado, healthcheck `pg_isready`.
- `pnpm dev` (Turborepo) sobe web, api e worker; o script de bootstrap verifica a conexão com o banco e falha com mensagem clara (“PostgreSQL indisponível em localhost:5432 — rode `pnpm db:up`”), sem esconder o erro.
- Scripts planejados: `pnpm db:up`, `db:migrate`, `db:revert`, `db:seed`, `lint`, `typecheck`, `test`, `test:integration`, `test:e2e`, `build`.

## CI (local primeiro; GitHub Actions só quando houver repositório aprovado)
lint → typecheck → unit → integration (PostgreSQL service) → e2e smoke → `pnpm audit --prod` + scanner de segredos → build → Lighthouse CI.

## Observabilidade
Logs JSON (pino) com `correlationId`; tabela `job_runs` (início, fim, status, erro); `provider_status` (último sucesso, último erro, cota usada); `/health` com DB e idade do último snapshot.

## Backups (Fase 5)
`pg_dump` diário criptografado, retenção 14 diários + 8 semanais; restauração testada mensalmente com evidência.

## Hospedagem opcional (Fase 6 — estudo, sem contratar)
Comparar VPS Hostinger + Docker Compose + Caddy (HTTPS automático) × plataformas gerenciadas, por custo mensal real, PostgreSQL gerenciado/backup, worker persistente, domínio, uptime e recuperação. Exige worker sempre ativo (coleta e push), o que descarta hospedagem só-estática.

## Runbooks (a escrever na Fase 5)
Provedor fora do ar · cota esgotada · migration falhou · push 410 em massa · restauração de backup · rotação de chaves VAPID/sessão.
