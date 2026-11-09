# RETOMADA — ponto de partida de qualquer sessão (sempre atualizado)

**Atualizado:** 09/11/2026 (noite, ticket 05 fechado) · **Repositório:** GitHub **privado** `josefralmeidaads/bbdc-monitor` · **Branches:** `main` (padrão) = `fase-0-descoberta` · **Fase:** 3
Histórico (só se precisar): [2026-11-09-fase-0-descoberta.md](2026-11-09-fase-0-descoberta.md), [2026-11-09-retomada-ticket-04.md](2026-11-09-retomada-ticket-04.md).

## 1. Estado
- Tickets **01–05 = done** (code-review aplicado; evidências em `specs/evidence/04-skeleton/` e `specs/evidence/05-atlas-finance/`). Ticket 05 trouxe `packages/ui` (design system Atlas Finance, preset Tailwind 4), React Router 7 e `pnpm test:e2e` — ver ADR-0009.
- Monorepo funcionando nesta máquina: `pnpm dev` (web :5173, API :3333, worker), PostgreSQL 17.11 em Docker na porta **5434**.
- Testes: `pnpm test` 70/70 (unit) · `pnpm test:integration` 5/5 · `pnpm test:e2e` 67 + 1 pulado · typecheck 8/8 · lint 0 · audit 0.

## 2. Próximo trabalho (frontier)
1. **Ticket 06 — Carteira ponta a ponta** (`specs/tickets/issues/06-carteira-inicial-ponta-a-ponta-com-cotacao-fake.md`): primeiro código de `packages/domain` (decimal.js), TDD seam 1 com os literais da tabela DR-19 (`specs/030`). A seção “O que o plano diz hoje?” do Início (`apps/web/src/pages/HomePage.tsx`) é onde entra a carteira; use os componentes de `@bbdc/ui` (`Section`, `Fact`, `Tarja`, estados) e o tipo `type-verdict` só para o rótulo do plano.
2. Depois do 06: 11, 19, 26 ficam livres (26 amplia o `e2e/` existente: viewports, trace/HAR sanitizado).

## 3. Como começar (copie)
**Máquina/conta nova** (pré-requisitos: Git, Node 22.13+, pnpm 9.12.0, Docker com virtualização, Google Chrome (para `test:e2e`), GitHub CLI autenticado com acesso ao repo privado):
```bash
gh repo clone josefralmeidaads/bbdc-monitor && cd bbdc-monitor   # outra conta GitHub: o dono precisa adicioná-la como colaboradora
cp .env.example .env                  # troque POSTGRES_PASSWORD e as duas URLs (mesma senha); .env nunca vai pro git
```
**Sempre** (mesma ou nova máquina):
```bash
git switch main && git pull --ff-only
docker desktop status                 # "running"; se "stopped", peça ao investidor para abrir o Docker Desktop
pnpm install --frozen-lockfile && pnpm db:up && pnpm db:migrate
pnpm test && pnpm test:integration && pnpm test:e2e   # esperado 70/70, 5/5 e 67 (+1 pulado) antes de mexer
git switch -c ticket/06-carteira   # um branch por ticket; mesclar na main após code-review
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
| impeccable | Autorizado pelo investidor em 09/11/2026 (launcher já baixado); sempre `IMPECCABLE_NO_TELEMETRY=1`. Rodar `context` uma vez e `detect --json <alvos>` ao fim da UI |
| Efeito “só na primeira vez” no React | `StrictMode` roda efeitos 2× na montagem e o `useRef` sobrevive: compare com o valor anterior, não com um flag “primeira vez” (bug real: roubava o foco do skip link) |
| Playwright `getByRole` | Ignora elementos com `display:none` (correto para a11y). Para contar as duas navs use `includeHidden: true`; espere o `h1` antes de `.all()` |
| `pnpm test:e2e` | Usa o **Chrome instalado** (`channel: "chrome"`), não baixa navegador; sobe só o Vite (API mockada por `page.route`). Os erros “http proxy error /api/v1/health” no log são esperados |
| Cores do tema | Mude só `packages/ui/src/tokens.css` e rode `pnpm test` (contraste AA lido do arquivo real); a paleta padrão do Tailwind foi removida de propósito |

## 5. Outra conta ou máquina
- Skills `to-spec`, `to-tickets`, `implement`, `grill-me`, `handoff`, `setup-matt-pocock-skills`: remover `disable-model-invocation` em `~/.claude/skills/*/SKILL.md` (ou o investidor chama com `/nome`).
- Windows novo: virtualização no BIOS + `wsl.exe --install --no-distribution` (Admin) + reiniciar (README).
- Preferências do investidor estão no `CLAUDE.md` (pt-BR; perguntas em seleção com recomendada; commits locais ok; nada remoto/pago sem aprovação).

## 6. Skills sugeridas
`implement` · `tdd` · `code-review` (subagentes Standards + Spec em paralelo) · `ui-ux-pro-max` e `impeccable` (autorizado) em telas novas · `handoff` (atualize **este** arquivo ao fim da sessão).

## 7. Economia de tokens
Leia só: `CLAUDE.md` → este arquivo → o ticket ativo → specs/ADRs que ele citar. Não releia briefing, pesquisa XP, protótipo inteiro nem o histórico.
