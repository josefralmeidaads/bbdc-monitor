# RETOMADA — ponto de partida de qualquer sessão (sempre atualizado)

**Atualizado:** 09/11/2026 (fim da tarde) · **Repositório:** GitHub **privado** `josefralmeidaads/bbdc-monitor` · **Branches:** `main` (padrão) = `fase-0-descoberta` · **Fase:** 2 → 3
Histórico (só se precisar): [2026-11-09-fase-0-descoberta.md](2026-11-09-fase-0-descoberta.md), [2026-11-09-retomada-ticket-04.md](2026-11-09-retomada-ticket-04.md).

## 1. Estado
- Tickets **01, 02, 03, 04 = done** (04 com code-review aplicado; evidência em `specs/evidence/04-skeleton/`).
- Monorepo funcionando nesta máquina: `pnpm dev` (web :5173, API :3333, worker), PostgreSQL 17.11 em Docker na porta **5434**.
- Testes: `pnpm test` 3/3 (unit) · `pnpm test:integration` 5/5 · typecheck 6/6 · lint 0 · audit 0.

## 2. Próximo trabalho (frontier)
1. **Ticket 05 — Atlas Finance base** (`specs/tickets/issues/05-atlas-finance-base.md`): tokens do `DESIGN.md` num preset compartilhado, AppShell (bottom nav < 1024 / sidebar ≥ 1024), tema, estados, fontes **autohospedadas** (sem Google Fonts em runtime — CSP). Reaproveitar `prototype/index.html` como referência visual; não copiar o JS do protótipo.
2. **Ticket 06 — Carteira ponta a ponta** (depende de 04 e 05): primeiro código de `packages/domain` (decimal.js), TDD seam 1 com os literais da tabela DR-19 (`specs/030`).
3. Depois do 06: 11, 19, 26 ficam livres.

## 3. Como começar (copie)
**Máquina/conta nova** (pré-requisitos: Git, Node 22.13+, pnpm 9.12.0, Docker com virtualização, GitHub CLI autenticado com acesso ao repo privado):
```bash
gh repo clone josefralmeidaads/bbdc-monitor && cd bbdc-monitor   # outra conta GitHub: o dono precisa adicioná-la como colaboradora
cp .env.example .env                  # troque POSTGRES_PASSWORD e as duas URLs (mesma senha); .env nunca vai pro git
```
**Sempre** (mesma ou nova máquina):
```bash
git switch main && git pull --ff-only
docker desktop status                 # "running"; se "stopped", peça ao investidor para abrir o Docker Desktop
pnpm install --frozen-lockfile && pnpm db:up && pnpm db:migrate
pnpm test && pnpm test:integration    # esperado 3/3 e 5/5 antes de mexer em qualquer coisa
git switch -c ticket/05-atlas-finance-base   # um branch por ticket; mesclar na main após code-review
```
**Git remoto:** push para este repositório privado foi aprovado em 09/11/2026. Ao fim de cada ticket, **confirme com o investidor (seleção) antes do push**; nunca force-push, nunca torne o repo público.

## 4. Armadilhas (já custaram tempo — não repetir)
| Situação | Faça assim |
|---|---|
| Porta 5432/5433 | São de outros projetos do investidor; **não pare esses containers**. O BBDC usa 5434 (`POSTGRES_PORT`) |
| Encerrar `pnpm dev` iniciado em background | `TaskStop` deixa Vite/tsx órfãos no Windows. Encerre a árvore: `taskkill /PID <pid-do-turbo> /T /F` (conferir antes que a linha de comando contém `INVEST_MONITOR`) |
| Vite importando pacote interno TS | Scripts do web usam `vite --configLoader runner` (Node 22.13 não importa `.ts` de `@bbdc/*`) |
| TypeScript | Ficar em **6.0.x** (typescript-eslint `<6.1`) — ADR-0008 |
| Banco | Só via `@bbdc/database` (`createDatabase`, `prepareTestDatabase`); TypeORM/pg fora do pacote = erro de lint. `EntitySchema`, sem decorators; `where` com null → use `IsNull()` |
| Env | Nova variável = schema Zod em `packages/config` + `.env.example`; nunca `process.env` direto |
| `bbdc_test` ausente | Volume antigo: `docker compose -f infra/docker-compose.yml --env-file .env exec postgres createdb -U bbdc bbdc_test` |
| Capturas < 500 px / página lenta | `scripts/evidence/capture.sh` (iframe + ffmpeg); `VTB=12000` se depender de rede |
| TDD | Rodar o teste **vermelho antes** de implementar; se não der, registrar e fazer mutação deliberada |
| `rm` com variável (Git Bash) | `"${VAR:?}"` |
| `git push` trava (Git Credential Manager abre janela invisível ao agente) | Use o login do `gh` só no comando: `git -c credential.helper= -c "credential.helper=!gh auth git-credential" push` (não altere a config global sem pedir) |
| impeccable | Nova autorização do investidor antes de usar o launcher; sempre `IMPECCABLE_NO_TELEMETRY=1` |

## 5. Outra conta ou máquina
- Skills `to-spec`, `to-tickets`, `implement`, `grill-me`, `handoff`, `setup-matt-pocock-skills`: remover `disable-model-invocation` em `~/.claude/skills/*/SKILL.md` (ou o investidor chama com `/nome`).
- Windows novo: virtualização no BIOS + `wsl.exe --install --no-distribution` (Admin) + reiniciar (README).
- Preferências do investidor estão no `CLAUDE.md` (pt-BR; perguntas em seleção com recomendada; commits locais ok; nada remoto/pago sem aprovação).

## 6. Skills sugeridas
`implement` · `tdd` · `code-review` (subagentes Standards + Spec em paralelo) · `ui-ux-pro-max` e `impeccable` (ticket 05, este com autorização) · `handoff` (atualize **este** arquivo ao fim da sessão).

## 7. Economia de tokens
Leia só: `CLAUDE.md` → este arquivo → o ticket ativo → specs/ADRs que ele citar. Não releia briefing, pesquisa XP, protótipo inteiro nem o histórico.
