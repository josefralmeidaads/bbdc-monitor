# 100 — Deploy e operações

- **Status:** Desenvolvimento local apenas. **Nenhum deploy, domínio, VPS ou repositório remoto sem aprovação explícita.**

## Ambiente local (Fase 2)
- Pré-requisitos verificados nesta máquina em 09/11/2026: Node v22.13.0, pnpm 9.12.0, Docker 29.6.1, Docker Compose v5.3.0, Git 2.55.0. `psql` não instalado (não necessário: usar o container).
- `infra/docker-compose.yml`: `postgres:17.11-alpine` (tag fixada), volume nomeado, healthcheck `pg_isready`, porta do host `POSTGRES_PORT` (padrão **5434**; 5432/5433 são usadas por outros projetos nesta máquina).
- `pnpm dev` (Turborepo) sobe web, api e worker; o preflight (`scripts/dev-preflight.mjs`) checa Node, `.env` e a porta do PostgreSQL e, se o banco estiver fora, **avisa em destaque e sobe mesmo assim** (decisão do ticket 04: a falha não é escondida; o `/health` responde 503 com mensagem clara e a API/worker registram o erro em log JSON).
- Scripts existentes: `pnpm db:up`, `db:down`, `db:migrate`, `db:revert`, `lint`, `typecheck`, `test`, `test:integration`, `build`. Planejados: `db:seed`, `test:e2e`.

## CI (local primeiro; GitHub Actions só quando houver repositório aprovado)
lint → typecheck → unit → integration (PostgreSQL service) → e2e smoke → `pnpm audit --prod` + scanner de segredos → build → Lighthouse CI.

## Observabilidade
Logs JSON (pino) com `correlationId`; tabela `job_runs` (início, fim, status, erro); `provider_status` (último sucesso, último erro, cota usada); `/health` com DB e idade do último snapshot.

## Backups (Fase 5)
`pg_dump` diário criptografado, retenção 14 diários + 8 semanais; restauração testada mensalmente com evidência.
**Local, hoje (ticket 29, 11/11/2026):** `pg_dump` 1×/pregão pelo worker (+ `pnpm db:backup`), cada um **restaurado num banco limpo e conferido** tabela a tabela; 14 cópias em `BACKUP_DIR` (padrão `../BBDC_BACKUPS`, fora do repositório). **Ainda sem criptografia, sem semanais e no mesmo disco do PC** — ficam para a Fase 5 (ou antes, se o investidor aprovar uma cópia fora do PC).

## Hospedagem opcional (Fase 6 — estudo, sem contratar)
Comparar VPS Hostinger + Docker Compose + Caddy (HTTPS automático) × plataformas gerenciadas, por custo mensal real, PostgreSQL gerenciado/backup, worker persistente, domínio, uptime e recuperação. Exige worker sempre ativo (coleta e push), o que descarta hospedagem só-estática.

## Runbooks (a escrever na Fase 5)
Provedor fora do ar · cota esgotada · migration falhou · push 410 em massa · restauração de backup · rotação de chaves VAPID/sessão.
