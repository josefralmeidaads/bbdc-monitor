# Retomada — ticket 04 (SUPERADO: ticket 04 concluído; use RETOMADA.md)

**Atualizado:** 09/11/2026 · **Branch:** `fase-0-descoberta` (sem remoto) · **Fase:** 2 (gate da Fase 1 aprovado)
Histórico completo (não reler sem necessidade): [2026-11-09-fase-0-descoberta.md](2026-11-09-fase-0-descoberta.md).

## 1. Onde paramos
Ticket [04](../tickets/issues/04-esqueleto-executavel.md) `in-progress`. Código pronto; **falta só a verificação com banco real**. Bloqueio: Docker Desktop “Virtualization support not detected” (firmware OK, `HypervisorPresent=False`). O investidor ia rodar `wsl.exe --install --no-distribution` como Admin e reiniciar.

Verificado: `pnpm typecheck` (6/6) · `pnpm lint` (0) · `pnpm build` · `apps/api/src/health-database-down.integration.test.ts` verde + mutação detectada.
**Nunca rodou:** `db:up`, migrate/revert, `apps/api/src/health.integration.test.ts` (200 + heartbeat), `pnpm dev` ponta a ponta.

## 2. Passos exatos para fechar o ticket 04
```bash
docker desktop status                       # precisa "running"; se não, peça ao investidor (não force)
[ -f .env ] || cp .env.example .env         # outra máquina/conta: .env NÃO está no git; troque a senha local
pnpm install --frozen-lockfile
pnpm db:up                                  # postgres:17-alpine em 127.0.0.1:5432; cria bbdc_test na 1ª subida do volume
pnpm db:migrate && pnpm db:revert && pnpm db:migrate   # CA: aplicar, reverter, reaplicar
pnpm test:integration                       # esperado: 2 arquivos, 3 testes verdes
pnpm dev                                    # web :5173 (tela Status) · api :3333/api/v1/health · worker heartbeat
pnpm typecheck && pnpm lint && pnpm build
```
Depois: skill `code-review` (fixed point: `c26b33b`; mencione que o 1º teste não rodou em vermelho antes da implementação — compensado por mutação) → corrigir achados → marcar ticket 04 `done` com a saída real dos comandos → commit.

## 3. Armadilhas conhecidas (evitam bugs e retrabalho)
| Situação | Faça assim |
|---|---|
| `bbdc_test` não existe | O script de init só roda num volume novo. `docker compose -f infra/docker-compose.yml --env-file .env exec postgres createdb -U bbdc bbdc_test` |
| Porta 5432 ocupada | Ajuste a porta no compose **e** nas duas URLs do `.env` |
| Atualizar TypeScript | **Não** passar para 7.x: typescript-eslint 8.72 aceita `<6.1` ([ADR-0008](../adr/0008-toolchain-and-env.md)) |
| Nova entidade TypeORM | `EntitySchema` + tipos de coluna explícitos; **sem decorators**; TypeORM só em `packages/database` (o ESLint barra) |
| `where` com `null`/`undefined` | TypeORM 1.x **lança erro** (`invalidWhereValuesBehavior`); use `IsNull()` |
| Variável de ambiente nova | Adicione ao schema Zod em `packages/config` e ao `.env.example`; nunca leia `process.env` direto |
| `rm` com variável no Git Bash | Use `"${VAR:?}"` (o guard bloqueia `rm $VAR/*`) |
| Capturas < 500 px | Chrome headless não respeita; use `scripts/evidence/capture.sh` (iframe + ffmpeg) |
| impeccable | Launcher autorizado **só** no ticket 01; nova autorização para usar de novo. Sempre `IMPECCABLE_NO_TELEMETRY=1` |
| Migrations | Nome `<epoch-ms>-Nome.ts` com data real (ex.: 1794225600000 = 09/11/2026); registre no `data-source.ts` |
| Testes | `pnpm test` = unit (sem banco, `passWithNoTests` até o ticket 06); integração só com `TEST_DATABASE_URL` → `bbdc_test` |

## 4. Outra conta ou máquina
- Skills: `to-spec`, `to-tickets`, `implement`, `grill-me`, `handoff`, `setup-matt-pocock-skills` precisam de `disable-model-invocation` removido em `~/.claude/skills/*/SKILL.md` (ou o usuário as chama com `/nome`). A configuração das skills já está no repo (`docs/agents/`).
- Não há memória fora do repo: preferências do investidor estão abaixo.
- Docker precisa da virtualização habilitada (README, seção Windows).

## 5. Preferências e regras do investidor (vinculantes)
- Responder **em pt-BR**. Quando precisar de decisão, perguntar em **formato de seleção (AskUserQuestion), com a opção recomendada indicada**.
- Commits locais permitidos ao fim de cada ticket; **nunca** remoto, push, deploy, gastos ou cadastro em serviço (ex.: token brapi) sem aprovação.
- Saldo não aplicado atual: R$ 486,56 (reconciliado; DR-02). Fonte de cotação: gratuita + “Atualizar agora” honesto (RF-17).

## 6. Próximos tickets (frontier após o 04)
**05** Atlas Finance base (tokens/AppShell — reaproveitar `DESIGN.md` e `prototype/index.html`) → **06** carteira ponta a ponta (primeiro código de domínio; TDD seam 1 com literais da tabela DR-19 em `specs/030`). Também liberados após o 06: 11, 19, 26.

## 6.1 Skills sugeridas
`implement` (ticket 05/06) · `tdd` (seams aprovados: domínio puro, API+Postgres real, E2E) · `code-review` (fim de cada ticket) · `impeccable` só com autorização + `ui-ux-pro-max` (ticket 05) · `handoff` (fim da sessão) · `grilling` só para lacuna bloqueante.

## 7. Economia de tokens
Leia apenas: `CLAUDE.md` → este arquivo → o ticket ativo em `specs/tickets/issues/` → as specs/ADRs que o ticket citar. Não releia a pesquisa XP, o briefing mestre nem o protótipo inteiro, a menos que o ticket exija.
