# RETOMADA — ponto de partida de qualquer sessão (sempre atualizado)

**Atualizado:** 09/11/2026 (fim da tarde, ticket 06 com código pronto) · **Repositório:** GitHub **privado** `josefralmeidaads/bbdc-monitor` · **Branch ativo:** `ticket/06-carteira` (1 commit WIP à frente da `main`; ainda **não** mesclado) · **Fase:** 3
Histórico (só se precisar): [2026-11-09-fase-0-descoberta.md](2026-11-09-fase-0-descoberta.md), [2026-11-09-retomada-ticket-04.md](2026-11-09-retomada-ticket-04.md).

## 1. Estado
- Tickets **01–05 = done**. **Ticket 06: código pronto, testado e revisado (code-review Standards + Spec já aplicado)**; faltam só docs, recaptura de evidência e fechamento (§2). Resumo completo, decisões do investidor e saídas reais nos *Comments* do [ticket 06](../tickets/issues/06-carteira-inicial-ponta-a-ponta-com-cotacao-fake.md) — **leia-os, não refaça nada.**
- Testes no branch: `pnpm test` **107/107** · `pnpm test:integration` **16/16** · `pnpm test:e2e` **91 + 1 pulado** · typecheck 10/10 · lint 0 · build ok · audit 0.
- Novos pacotes: `packages/domain` (decimal.js; `computePortfolio`, `parseManualQuote`, porta `MarketDataProvider`) e `packages/testing` (`FakeProvider`). Novos comandos: `pnpm db:seed`, `pnpm quote:fake [13.28]`, `pnpm quote:manual 13,42 "09/11/2026 16:39"`.
- **Decisões do investidor em 09/11/2026 (não perguntar de novo):** compra em 06/11/2026; seed 491,60 + reconciliação −5,04 ⇒ tela R$ 486,56; com cotação “Plano ainda não avaliado” até o ticket 14; cotação manual permitida (fonte MANUAL); **depois do 06 vem a brapi já** (ticket 09, puxando só o mínimo de 07/08).

## 2. Próximo trabalho (frontier) — nesta ordem
**A. Fechar o ticket 06 (só docs; o código não precisa mudar):**
1. `specs/050-api-contracts.md` › exemplo `GET /portfolio`: trocar pelo formato real de `packages/contracts/src/portfolio.ts` (`mark{quoteId, price, marketTimestamp, receivedAt, quoteAgeSeconds, isRealtimeVerified:false, source}`, `recommendation` anulável = “plano não avaliado”, `servedAt`; sem `dayResult` — é do ticket 13).
2. `GLOSSARY.md`: `Transaction` já é o nome no código; acrescentar `Portfolio`/`CashPosition`, “Cotação manual” (`MANUAL`, `parseManualQuote`), e que `mark.price` no contrato = `latestEligiblePrice`.
3. Ticket 06: `Status: done`, marcar os 4 CA, corrigir “saldo R$ 491,60” ⇒ “R$ 486,56 (DR-02)” no *What to build* e no EPIC-02.
4. `specs/README.md` (matriz RF-01 ⇒ evidência `evidence/06-carteira/README.md`), `README.md` (seed e comandos de cotação na ordem de primeira execução), `CLAUDE.md` › Comandos (contagens novas acima; `db:seed` deixa de ser “planejado”).
5. Recapturar evidência (as PNGs em `specs/evidence/06-carteira/` são de antes da idade/selo Manual): repetir o spec temporário de captura (modelo no histórico do ticket: `page.screenshot` com `mockPortfolio`, larguras 320/390/1280, temas dark/light, com/sem cotação e **manual**) e criar `specs/evidence/06-carteira/README.md` com comandos e saídas.
6. Commit `docs(portfolio): close ticket 06`, `git switch main && git merge --ff-only ticket/06-carteira`, **perguntar ao investidor (seleção) antes do push**.

**B. Brapi já (ticket 09, decidido):** pedir ao investidor que **ele** crie a conta gratuita e cole `BRAPI_TOKEN` no `.env` (o agente nunca cria conta nem vê o token). Implementar: schema Zod do token em `packages/config` + `.env.example`; `BrapiProvider` (porta `MarketDataProvider` do domínio; timeout 5 s, 429 com `Retry-After`); coleta no worker a cada 15 min no pregão (10h–18h, grade da spec 040) + 1 pós-fechamento; mínimo do 07 (`classifyFreshness` só com ATRASADO/DESATUALIZADO/ULTIMO_FECHAMENTO, TDD com os casos da spec 040) e do 08 (dia útil + horário; feriados B3 2026 em config). UI: selo “brapi · ~30 min”, **nunca** “ao vivo”. Smoke real manual opcional, respeitando a cota.

## 3. Como começar (copie)
**Máquina/conta nova** (pré-requisitos: Git, Node 22.13+, pnpm 9.12.0, Docker com virtualização, Google Chrome (para `test:e2e`), GitHub CLI autenticado com acesso ao repo privado):
```bash
gh repo clone josefralmeidaads/bbdc-monitor && cd bbdc-monitor   # outra conta GitHub: o dono precisa adicioná-la como colaboradora
cp .env.example .env                  # troque POSTGRES_PASSWORD e as duas URLs (mesma senha); .env nunca vai pro git
```
**Sempre** (mesma ou nova máquina):
```bash
git fetch && git switch ticket/06-carteira && git pull --ff-only   # o trabalho do 06 está NESTE branch, não na main
docker desktop status                 # "running"; se "stopped", peça ao investidor para abrir o Docker Desktop
pnpm install --frozen-lockfile && pnpm db:up && pnpm db:migrate && pnpm db:seed
pnpm test && pnpm test:integration && pnpm test:e2e   # esperado 107/107, 16/16 e 91 (+1 pulado) antes de mexer
```
**Banco de dev é local (não vai pelo Git).** Em máquina nova, depois do seed, recrie a cotação manual observada: `pnpm quote:manual 13,42 "09/11/2026 16:39"`. Confira com `pnpm dev` → Início: R$ 536,80 · +R$ 28,40 (+5,59%) · caixa R$ 486,56.
**Git remoto:** push para este repositório privado foi aprovado em 09/11/2026. Ao fim de cada ticket, **confirme com o investidor (seleção) antes do push**; nunca force-push, nunca torne o repo público.

## 4. Armadilhas (já custaram tempo — não repetir)
| Situação | Faça assim |
|---|---|
| Porta 5432/5433 | São de outros projetos do investidor; **não pare esses containers**. O BBDC usa 5434 (`POSTGRES_PORT`) |
| Encerrar `pnpm dev`/API iniciados em background | `TaskStop` deixa Vite/tsx órfãos no Windows. Encerre a árvore: `taskkill /PID <pid> /T /F` (conferir antes que a linha de comando contém `INVEST_MONITOR`) |
| Vite importando pacote interno TS | Scripts do web usam `vite --configLoader runner` (Node 22.13 não importa `.ts` de `@bbdc/*`) |
| TypeScript | Ficar em **6.0.x** (typescript-eslint `<6.1`) — ADR-0008 |
| Banco | Só via `@bbdc/database` (`createDatabase`, `prepareTestDatabase`); TypeORM/pg fora do pacote = erro de lint. `EntitySchema`, sem decorators; `where` com null → use `IsNull()`. Tabela nova ⇒ incluir no `TRUNCATE` de `prepareTestDatabase` |
| Dinheiro | `@bbdc/domain` (`Decimal`, `toFixed2`); JSON e banco com string decimal; na web, formatar **só texto** (`apps/web/src/format.ts`), nunca `Number()` |
| Editar código com `$` via script Node | Em `String.replace`, `$$` vira `$` (quebrou “+R$”). Para trechos com `$`, use a ferramenta Edit |
| Snapshot FAKE no banco de dev | O preço elegível ainda não filtra fonte: vale o mais recente por `marketTimestamp`. Ao ligar a brapi (09), excluir `FAKE` fora de dev/teste |
| Env | Nova variável = schema Zod em `packages/config` + `.env.example`; nunca `process.env` direto |
| `bbdc_test` ausente | Volume antigo: `docker compose -f infra/docker-compose.yml --env-file .env exec postgres createdb -U bbdc bbdc_test` |
| Capturas | E2E/Playwright com `mockPortfolio` (determinístico) ou `scripts/evidence/capture.sh` (`VTB=12000` se depender de rede) |
| TDD | Rodar o teste **vermelho antes** de implementar; se não der, registrar e fazer mutação deliberada |
| `rm` com variável (Git Bash) | `"${VAR:?}"` |
| `git push` trava (Git Credential Manager abre janela invisível ao agente) | Use o login do `gh` só no comando: `git -c credential.helper= -c "credential.helper=!gh auth git-credential" push` (não altere a config global sem pedir) |
| impeccable | Autorizado pelo investidor em 09/11/2026 (launcher já baixado); sempre `IMPECCABLE_NO_TELEMETRY=1`. Rodar `context` uma vez e `detect --json <alvos>` ao fim da UI |
| Efeito “só na primeira vez” no React | `StrictMode` roda efeitos 2× na montagem e o `useRef` sobrevive: compare com o valor anterior, não com um flag “primeira vez” |
| Playwright `getByRole` | Ignora elementos com `display:none`. Para contar as duas navs use `includeHidden: true`; espere o `h1` antes de `.all()`. `page.route` registrado depois vence (use `mockPortfolio` dentro do teste para trocar o cenário) |
| `pnpm test:e2e` | Usa o **Chrome instalado** (`channel: "chrome"`); sobe só o Vite (API mockada por `page.route`; fixtures validadas pelo Zod). Os erros “http proxy error /api/v1/…” no log são esperados |
| Cores do tema | Mude só `packages/ui/src/tokens.css` e rode `pnpm test` (contraste AA lido do arquivo real) |

## 5. Outra conta ou máquina
- Skills `to-spec`, `to-tickets`, `implement`, `grill-me`, `handoff`, `setup-matt-pocock-skills`: remover `disable-model-invocation` em `~/.claude/skills/*/SKILL.md` (ou o investidor chama com `/nome`).
- Windows novo: virtualização no BIOS + `wsl.exe --install --no-distribution` (Admin) + reiniciar (README).
- Preferências do investidor estão no `CLAUDE.md` (pt-BR; perguntas em seleção com recomendada; commits locais ok; nada remoto/pago/cadastro sem aprovação).

## 6. Skills sugeridas
`tdd` · `code-review` (subagentes Standards + Spec em paralelo; já feito no 06) · `ui-ux-pro-max` e `impeccable` em telas novas · `handoff` (atualize **este** arquivo ao fim da sessão).

## 7. Economia de tokens
Leia só: `CLAUDE.md` → este arquivo → *Comments* do ticket 06 → os arquivos citados em §2. Não releia briefing, pesquisa XP, protótipo inteiro nem o histórico. Para o §2.A não é preciso abrir código além de `packages/contracts/src/portfolio.ts`.
