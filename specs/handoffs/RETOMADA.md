# RETOMADA — ponto de partida de qualquer sessão (sempre atualizado)

**Atualizado:** 09/11/2026 18h30 (fim da sessão 2) · **Repositório:** GitHub **privado** `josefralmeidaads/bbdc-monitor` · **Branch ativo:** `ticket/09-brapi` (enviado ao GitHub; **não** mesclado na `main`) · **Fase:** 3
Histórico (só se precisar): [2026-11-09-fase-0-descoberta.md](2026-11-09-fase-0-descoberta.md), [2026-11-09-retomada-ticket-04.md](2026-11-09-retomada-ticket-04.md).

## 1. Estado (não refazer nada disto)
- Tickets **01–06 done**. **09 (brapi)** e **34 (MT5, ADR-0010)**: código pronto e verde, abertos. O 09 espera a PoC de 5 pregões ([R-03](../research/2026-11-09-r03-brapi-poc.md), dia 1 feito); o 34 espera a **medição no pregão** contra o Home Broker. Detalhes nos *Comments* do [ticket 09](../tickets/issues/09-coleta-brapi-pelo-worker.md) e do [ticket 34](../tickets/issues/34-cotacao-mt5-da-corretora.md).
- **Funcionando em 09/11 18h28** (validado contra prints da XP): `pnpm dev` = web 5173 + API 3333 + worker + ponte MT5 3340; Início **R$ 13,42 · MT5 · último fechamento · R$ 536,80 · +R$ 28,40 (+5,59%)**, idêntico à XP; caixa R$ 486,56 idêntico.
- Testes: `pnpm test` **207/207** · `test:integration` **23/23** · `test:mt5-bridge` **17/17** · `test:e2e` **99 + 1 pulado** · typecheck 10/10 · lint 0 · build ok · audit 0.
- MT5: investidor logou o **simulador XP** (`XPMT5-DEMO`, conta demo — sem acesso ao dinheiro) no MetaTrader 5 deste PC; também contratou o MT5 real (`XPMT5-PRD`, credenciais por e-mail). Servidor em horário de Brasília ⇒ `MT5_SERVER_UTC_OFFSET_HOURS=-3` confirmado.
- **Decisões do investidor (não perguntar de novo):** compra 06/11/2026; caixa R$ 486,56; “Plano ainda não avaliado” até o 14; **print da XP = `pnpm quote:manual <preço> "<dd/mm/aaaa hh:mm>"`**; brapi com o token dele; calendário fora de 2026 ⇒ parar e avisar; **tempo real = MT5 da XP logado no terminal dele** (credenciais só no MT5, nunca no app; senha de investidor recomendada; app só lê cotação); simulador primeiro, real só se o simulador atrasar; atualização a cada 5 s, brapi como reserva; nada de websocket de portais.

## 2. Próximo trabalho (frontier) — nesta ordem
**A. ✅ 10/11 — Horário do MT5 corrigido** (último tick de negócio a partir da última barra M1 via `copy_ticks_range` + `COPY_TICKS_TRADE`, pega o leilão das 18:05; detalhes no ticket 34). Opcional ainda: `previousClose` = `symbol_info().session_close` (no simulador = fechamento anterior 13,03; confirmar no pregão).
**B. ✅ 10/11 — Medição concluída: simulador MT5 = Home Broker ao segundo, manter simulador (ticket 34).** Antes era: com `pnpm dev` no ar e o MT5 logado, pedir 2–3 prints do Home Broker com horário e comparar com “horário do tick” da Início. Segundos ⇒ manter o simulador; atrasado ⇒ MT5 real (`XPMT5-PRD`). Registrar no ticket 34 e no R-03 (comparar também a brapi).
**B2. Início com linhas iguais ao cartão da XP** (decidido em 10/11, seleção): na seção “Quanto vale a posição?”, linhas Quantidade 40 · Preço médio R$ 12,71 · Preço atual R$ 13,42 (fonte/horário embaixo) · Posição R$ 536,80 · Resultado total +R$ 28,40 (+5,59%) · Valor aplicado R$ 508,40, mesmos nomes e ordem da XP, para conferir item a item. Fazer **depois** da medição; E2E + axe.
**C. Ticket 09:** PoC dias 2–5 (tabela no R-03); depois `code-review` (Standards + Spec) dos tickets 09 e 34 e fechamento.
**D. Git:** perguntar ao investidor (seleção) antes de mesclar na `main` e antes de cada push.
**E. Depois:** 17 com **gráfico de candles + volume estilo app XP atual / MT5** (pedido 10/11, detalhes no ticket 17), 07 (painel Transparência, `out_of_order`), 13 (resultado do dia; XP usa base valor aplicado — 3,07% vs 2,99% pela DR-07), 08 (status do mercado na UI; 2027 quando a B3 publicar), 10 (COTAHIST).

## 3. Como começar (copie)
**Máquina/conta nova** (pré-requisitos: Git, Node 22.13+, pnpm 9.12.0, Docker com virtualização, Google Chrome (para `test:e2e`), GitHub CLI autenticado com acesso ao repo privado):
```bash
gh repo clone josefralmeidaads/bbdc-monitor && cd bbdc-monitor   # outra conta GitHub: o dono precisa adicioná-la como colaboradora
cp .env.example .env                  # troque POSTGRES_PASSWORD e as duas URLs (mesma senha); .env nunca vai pro git
```
**Sempre** (mesma ou nova máquina):
```bash
git fetch && git switch ticket/09-brapi && git pull --ff-only   # enquanto o 09/34 não forem mesclados
docker desktop status                 # "running"; se "stopped", peça ao investidor para abrir o Docker Desktop
pnpm install --frozen-lockfile && pnpm db:up && pnpm db:migrate && pnpm db:seed
pnpm test && pnpm test:integration && pnpm test:mt5-bridge && pnpm test:e2e   # esperado 207/207, 23/23, 17/17 e 99 (+1 pulado)
pnpm mt5:setup                        # só se apps/mt5-bridge/.venv não existir (máquina nova)
```
**Rotina do investidor a cada pregão (já explicada a ele em 09/11):** abrir o MetaTrader 5 (reconecta sozinho no `XPMT5-DEMO`, senha salva) → `pnpm dev` (sobe web, API, worker e ponte) → Início em `localhost:5173`, linha “MetaTrader 5: conectado”. O MT5 é lido das 10h às 18h30 (a cada 5 s); fora disso a Início mostra o último fechamento. “MT5 sem resposta” ⇒ MT5 fechado/deslogado.
**Outra conta Claude na mesma máquina:** `.env` (com `BRAPI_TOKEN` e `MT5_ENABLED=true`), banco e `.venv` continuam aqui; só leia este arquivo. **Máquina nova:** o investidor precisa colar de novo o `BRAPI_TOKEN` no `.env` (nunca vai pelo Git), instalar e logar o MT5, e `MT5_ENABLED=true`.
**Banco de dev é local (não vai pelo Git).** Em máquina nova, depois do seed, recrie a última cotação manual observada: `pnpm quote:manual 13,40 "09/11/2026 17:19"`. Confira com `pnpm dev` → Início: R$ 536,00 · +R$ 27,60 (+5,43%) · caixa R$ 486,56. A brapi só coleta com `BRAPI_TOKEN` no `.env` (o investidor fornece).
**Captura nova da XP = cotação manual, não seed.** O seed só tem lançamentos (compra, orçamento, saldo, reconciliação). Se a XP mostrar quantidade/custo diferentes, aí sim é lançamento novo (com aprovação, ticket 11/12).
**Git remoto:** push para este repositório privado foi aprovado em 09/11/2026. Ao fim de cada ticket, **confirme com o investidor (seleção) antes do push**; nunca force-push, nunca torne o repo público.

## 4. Armadilhas (já custaram tempo — não repetir)
| Situação | Faça assim |
|---|---|
| Segredos que o investidor cola no chat | Gravar **só** no `.env` (conferir `git check-ignore .env`), nunca repetir na resposta, em log, teste ou commit; chave que o app não usa (ex.: `mq-…` da MetaQuotes) ⇒ não gravar e sugerir revogar |
| MT5 `IPC timeout` | Terminal sem login na corretora (ou recém-aberto). A ponte tenta de novo a cada 30 s (5 s de limite); confira “authorized on …” no Diário |
| Horário do MT5 | Vem do servidor da corretora “como se fosse UTC”: ajuste `MT5_SERVER_UTC_OFFSET_HOURS` (padrão −3) na primeira ligação |
| Saída do Python em background | Use `python -u` ou `print(..., flush=True)`; sem isso o log fica vazio |
| Scripts Python com `\t`/`\M` em caminhos | Use barras normais (`C:/…`) ou a ferramenta Edit; `\t` vira tabulação |
| `pnpm test:e2e` com `pnpm dev` rodando | O E2E reaproveita o Vite da 5173 (`reuseExistingServer`): se o investidor reiniciar o `pnpm dev` no meio, falham vários `toHaveText` (visto em 09/11). Rode de novo com o servidor estável |
| 2 processos `python` da ponte | Normal no Windows: o `python.exe` do venv é um lançador que abre o Python real |
| Porta 5432/5433 | São de outros projetos do investidor; **não pare esses containers**. O BBDC usa 5434 (`POSTGRES_PORT`) |
| Encerrar `pnpm dev`/API iniciados em background | `TaskStop` deixa Vite/tsx órfãos no Windows. Encerre a árvore: `taskkill /PID <pid> /T /F` (conferir antes que a linha de comando contém `INVEST_MONITOR`). O modo automático pode bloquear o `taskkill`: aí peça ao investidor. **Ao fim da sessão, não deixe API/web rodando** |
| `EADDRINUSE :3333` ou resposta sem `quoteAgeSeconds` | Há uma API velha na porta: `netstat -ano \| grep ":3333 "` e veja a linha de comando do PID (Win32_Process) antes de agir |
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
Leia só: `CLAUDE.md` → este arquivo → o ticket 09 → os arquivos citados em §2.B (spec 040, `packages/domain/src/market-data.ts`, `packages/config`). Não releia briefing, pesquisa XP, protótipo inteiro nem o histórico do 06.
