# RETOMADA — ponto de partida de qualquer sessão (sempre atualizado)

**Atualizado:** 10/11/2026 ~14h30 (sessão 5, fim: troca de conta) · **Repositório:** GitHub **privado** `josefralmeidaads/bbdc-monitor` · **Branch ativo:** `ticket/09-brapi` (enviado ao GitHub; **não** mesclado na `main`) · **Fase:** 3
Histórico (só se precisar): [2026-11-09-fase-0-descoberta.md](2026-11-09-fase-0-descoberta.md), [2026-11-09-retomada-ticket-04.md](2026-11-09-retomada-ticket-04.md).

## 1. Estado (não refazer nada disto)
- Tickets **01–06 done** · **09 (brapi) cancelado** · **34 (MT5) done** · **17 (tela do ativo) done** (17a–17e + A0; [evidências](../evidence/17-tela-do-ativo/README.md)) · **35 (série BBDC3F) novo**, ready.
- **Prompt Mestre** ([docs/prompt-mestre-conselheiro.md](../../docs/prompt-mestre-conselheiro.md), versionado em 10/11): complementar ao CLAUDE.md (missão do Conselheiro, fases 0–9). Fase 0 (auditoria) feita em 10/11; **plano da Fase 1 aprovado** (ordem em §2). Decisões do investidor (seleção): **rótulos ficam os 5** (`DADOS_INSUFICIENTES`; “mercado fechado” é status do mercado, ticket 08); **nomes de frescor ficam** + estado novo de **falha de conexão** (ticket 07); **ticket 19 (login) logo depois do 17**. Registrado no GLOSSARY.
- **Sessão 5 (commitada):** fechamento do 17 (`d6e6f5d`, `e4d751b`); **PRODUCT.md, DESIGN.md e `.impeccable/design.json` regenerados** (`/impeccable document`, só documentação, Norte “O Home Broker do Plano”, aprovado pelo investidor); **ticket 19 em andamento** (ver §2 item 1).
- **Ticket 19 já feito (TDD, testado):** login single-user — senha só como hash **Argon2id** no banco (`app_credential`, definida por **`pnpm auth:senha`**, sem eco, recusa pipe); sessões em `auth_sessions` (cookie `__Host-bbdc_session` `HttpOnly; Secure; SameSite=Strict; Path=/`, 30 dias renovando 1×/h; banco guarda só o SHA-256); **CSRF** = token aleatório da sessão no cabeçalho `x-csrf-token` (sincronizador, sem `SESSION_SECRET`); limite **5/min** no login + **espera progressiva** (5 erros ⇒ 1 min, dobra até 15 min; contagem atômica `FOR UPDATE`; `pnpm auth:senha` zera); login novo encerra a sessão anterior do aparelho; 401/403/429 em problem+json genérico pt-BR; **helmet** na API; **CSP na página** pelo Vite (`server.headers` dev com `'unsafe-inline'`/`ws:`; `preview.headers` estrita, conferida sem violação no login e no gráfico); web com `AuthGate` (sem sessão, só a tela “Entrar”, nada da carteira é pedido), `apiFetch` (401 ⇒ volta ao login; mutações levam CSRF), “Sair deste aparelho” em Configurações. Pacotes aprovados e instalados (versões ≥ 14 dias): `@fastify/cookie@11.1.3`, `@fastify/rate-limit@11.2.1`, `@fastify/helmet@13.2.0`, `@node-rs/argon2@2.2.2`. Migration `CreateAuth1794600000000` **já aplicada** no banco de dev.
- **⚠️ O investidor precisa rodar `pnpm auth:senha`** (no terminal dele) para entrar; sem senha o app mostra só “Entrar”.
- Testes (saída real 10/11 ~14h25): `pnpm test` **240/240** · `test:integration` **45/45** · `test:mt5-bridge` **21/21** · `test:e2e` **142 + 2 pulados** · typecheck 10/10 · lint 0 · build ok · audit 0. (Uma rodada concorrente deu falhas falsas em `shell.spec` e 1 integração; repetidas isoladas, passaram — ver §4.)
- **Decisões do investidor (não perguntar de novo):** compra 06/11/2026; caixa R$ 486,56; “Plano ainda não avaliado” até o 14; print da XP = `pnpm quote:manual <preço> "<dd/mm/aaaa hh:mm>"`; calendário fora de 2026 ⇒ parar e avisar; **MT5 sempre, brapi removida**; simulador XP basta; **leitura a cada 2 s** (10/11, substitui 5 s); nada de websocket de portais; **Início com nomes/ordem da XP**; gráfico ADR-0011 + **linha da posição como a XP** (sem botão de zerar); **paleta XP nos dois temas com a marca JFA**; **tema padrão Automático**; **celular por Tailscale + HTTPS**; **logo dos emissores do Wikimedia Commons** (nunca da XP).

## 2. Próximo trabalho (frontier) — nesta ordem (plano da Fase 1 aprovado em 10/11)
**1. Terminar o ticket 19** (código principal pronto; falta isto, nesta ordem):
  a. **Celular servindo o build** (decisão do investidor 10/11, achado ALTO da revisão de segurança): hoje `pnpm celular` publica o **dev** (`:5173`) no tailnet ⇒ qualquer aparelho do tailnet baixa `/src/**` e `/@fs/**` (código, seed, specs) sem sessão e a CSP é a relaxada. Fazer `scripts/phone.mjs on`: `pnpm --filter @bbdc/web build`, subir `vite preview --configLoader runner --host 127.0.0.1 --port 4180 --strictPort` destacado (guardar PID; **4173 é de outro projeto**), `tailscale serve --bg --https=8443 http://127.0.0.1:4180`; `off`: `serve --https=8443 off` + encerrar só o PID cuja linha de comando contém `INVEST_MONITOR`. Acrescentar `preview.allowedHosts: [".ts.net"]` no `apps/web/vite.config.ts` (o `preview.proxy` de `/api` já existe). Até isso ficar pronto, **recomendar `pnpm celular:off`** quando não estiver usando.
  b. **ADR-0012 (login e sessão)** registrando: CSRF sincronizador por sessão no lugar do double-submit + `SESSION_SECRET` da spec 080; limite “por IP” vira balde global atrás do proxy (todos 127.0.0.1); risco aceito de bloqueio por alguém do tailnet (até 15 min; ACL resolve; CLI destrava); CSP dev × build; `__Host-` em `http://127.0.0.1` (Chrome ok; Safari/Firefox desktop podem recusar; iPhone usa HTTPS); HSTS só na API. Atualizar spec 080 (linhas 12, 13, 25), GLOSSARY (Sessão, Credencial, Espera progressiva), matriz RF-14 em `specs/README.md`, ticket 19 (marcar CA + comentário).
  c. Smells da revisão (juízo, baratos): bloco `proxy` repetido em `server`/`preview` do Vite (extrair `apiProxy`); `"camera=()…"` repetido em `app.ts` e `vite.config.ts`; `auth.integration.test.ts` ainda tem `cookieOf` próprio (pode usar o de `test-support`); `app.ts` foi reformatado pelo Prettier com largura ~80 (ruído; o resto do repo usa linhas longas — não reformatar outros arquivos); campo de senha estilizado direto em `apps/web/src/auth.tsx` (candidato a componente em `packages/ui`).
  d. Fechar: `code-review` só do delta, `pnpm test`/`test:integration`/`test:e2e`/build/audit, commit (+ push com confirmação).
**2. Defeito visual conhecido:** `DataTable` usa `rounded-lg`, que **não existe** no preset (raios só `xs/sm/md/pill`) ⇒ cantos retos; o investidor pediu 8 px. Corrigir (ex.: `rounded-md` 10 px ou token `--radius-lg: 8px` com aprovação) e o comentário “Escuro é o padrão” no topo de `tokens.css` (o padrão é Automático).
**3. Ticket 35** (série BBDC3F) — ordem do investidor: 19 → 35 → Conselheiro → fundamentos → notificações.
**4. Fase 4 (confiabilidade):** 07 (Transparência + estado de falha de conexão), 08 (status do mercado, cobre “mercado fechado”), 10 (COTAHIST), 12 (reconciliação dos R$ 5,04; **corrigir o exemplo do DR-12**: 486,56 − 268,00 = **R$ 218,56**), 11 (lançamentos com estorno).
**5. Conselheiro (Fase 5, na Início atual, sem 2º dashboard):** 14 (plano versionado + análise diária §11 do Prompt Mestre), 13 (resultado do dia; `computeDayResult` já existe), tickets novos via `to-spec`/`to-tickets` (revisão semanal; pesquisa de fonte autorizada de fundamentos; revisão mensal). Lembrar o princípio do investidor: **saber recomendar não fazer nada** e **confiabilidade antes de quantidade**.
**6. Depois:** 15, 18, 24, 16 · push 20, 21, 22, 23, 30 · operação assistida (ticket novo, sobre o 11) · 26, 28 (+ GitHub Actions), 29, 32 · A1 (Radix/shadcn **não instalados**; só com aprovação de pacotes).
**Pendente com o investidor:** `pnpm auth:senha`; ACL do Tailscale (máquina iluminar alcança o PC: `{"action":"accept","src":["autogroup:member"],"dst":["autogroup:self:*"]}` sem apagar `nodeAttrs`/funnel); teste em iPhone físico.
**Git:** perguntar (seleção) antes de mesclar `ticket/09-brapi` na `main`; a `main` local tem 1 commit (`b13bdea`) que não está no GitHub.

## 3. Como começar (copie)
**Máquina/conta nova** (pré-requisitos: Git, Node 22.13+, pnpm 9.12.0, Docker com virtualização, Google Chrome, GitHub CLI autenticado no repo privado, Python 3.12 para a ponte):
```bash
gh repo clone josefralmeidaads/bbdc-monitor && cd bbdc-monitor
cp .env.example .env                  # troque POSTGRES_PASSWORD e as duas URLs (mesma senha); .env nunca vai pro git
```
**Sempre** (mesma ou nova máquina):
```bash
git fetch && git switch ticket/09-brapi && git pull --ff-only
docker desktop status                 # "running"; se "stopped", peça ao investidor para abrir o Docker Desktop
pnpm install --frozen-lockfile && pnpm db:up && pnpm db:migrate && pnpm db:seed   # migrate aplica CreateQuoteBars se faltar
pnpm test && pnpm test:integration && pnpm test:mt5-bridge && pnpm test:e2e      # esperado 240, 45, 21 e 142 (+2 pulados)
pnpm mt5:setup                        # só se apps/mt5-bridge/.venv não existir (máquina nova)
```
**Rotina do investidor a cada pregão:** abrir o MetaTrader 5 (reconecta sozinho no `XPMT5-DEMO`) → `pnpm dev` → `localhost:5173`. Início: “MetaTrader 5: conectado desde …”; Ativo BBDC3: candles. MT5 lido das 10h às 18h30 (cotação e barras a cada 2 s); fora disso, último fechamento. **Depois de mudar código da ponte (`apps/mt5-bridge`), o `pnpm dev` precisa ser reiniciado** (Python não recarrega sozinho; API/worker/web recarregam).
**Outra conta Claude na mesma máquina:** `.env`, banco e `.venv` continuam aqui; só leia este arquivo. O `BRAPI_TOKEN` que sobrou no `.env` do investidor não é lido (pode apagar).
**Banco de dev é local.** Máquina nova: o worker recria as barras dos últimos 7 dias na 1ª subida com o MT5 aberto; a cotação vem do MT5 no pregão.
**Git remoto:** push aprovado pelo investidor para este repositório privado; confirme (seleção) antes de cada push que ele não pediu; nunca force-push, nunca público.

## 4. Armadilhas (já custaram tempo — não repetir)
| Situação | Faça assim |
|---|---|
| Segredos colados no chat | Gravar **só** no `.env` (conferir `git check-ignore .env`), nunca repetir; antes do push, varrer o diff (token, nº da conta MT5, nome do investidor) |
| Horário do MT5 | `symbol_info_tick().time` muda com bid/ask e de manhã volta a 17:54; o leilão das 18:05 é somado na barra M1 das 17:54. Use a ponte (`last_trade`), nunca o tick direto |
| MT5 `IPC timeout` / “MT5 sem resposta” | Terminal fechado ou sem login; a ponte tenta de novo a cada 30 s |
| `/rates` 404 `NOT_FOUND` na ponte | Ponte antiga rodando: reiniciar o `pnpm dev` |
| Python | `python -u` em background; caminhos com `/`; `ui-ux-pro-max`: rodar `python search.py` **de dentro** de `~/.claude/skills/ui-ux-pro-max/scripts` (com `-I` não acha `core`) |
| Scripts Python que editam `.ts` | `open(..., newline="\n")`; trocas sem `assert` falham em silêncio — sempre `assert a in s` |
| Heredoc grande no Bash dá “unexpected EOF” | Gravar o script com a ferramenta Write e rodar o arquivo |
| `pnpm test:e2e` com `pnpm dev` rodando | Reaproveita o Vite da 5173; se o `pnpm dev` reiniciar no meio, falhas falsas — rode de novo |
| Porta 5432/5433 | Outros projetos do investidor; **não pare**. BBDC usa 5434 |
| Encerrar processos em background | `taskkill /PID <pid> /T /F` só depois de conferir que a linha de comando contém `INVEST_MONITOR`; não deixe API/web rodando ao fim |
| Vite + pacote interno TS | Scripts do web usam `vite --configLoader runner` |
| TypeScript | Ficar em **6.0.x** (ADR-0008) |
| Banco | Só via `@bbdc/database`; `EntitySchema`; tabela nova ⇒ migration + `TRUNCATE` em `prepareTestDatabase` + stub em `http-conventions.integration.test.ts` |
| Dinheiro | `@bbdc/domain` (`Decimal`, `toFixed2`); web formata **só texto** (`format.ts`). Única exceção: `toPlot` em `PriceChart.tsx` (o canvas exige `number`, só desenho) |
| Preço elegível | Mais recente por `marketTimestamp`, exceto `FAKE` (fora de dev) e `BRAPI` (nunca) |
| Env | Variável nova = Zod em `packages/config` + `.env.example`; `MT5_ENABLED` vazio = ligado; `0/off/no/false` desligam (worker e `dev.mjs`) |
| Lint `unbound-method` | Callbacks em props como propriedade (`onX: (...) => void`), não método |
| Playwright | Rádio `sr-only` não aceita `check()`; os tipos de gráfico são `button role="radio"`. `page.route` registrado depois vence (`mockBars`, `mockPortfolio`) |
| axe `link-in-text-block` | Link no meio de texto precisa de sublinhado |
| Capturas da app real | Script Node **dentro de `e2e/`** com `import { chromium } from "@playwright/test"`, `channel: "chrome"`, esperar `canvas`/texto antes do `screenshot`; `capture.sh` fotografa antes da API responder. Captura da tela do PC: `shot.ps1` (PowerShell `CopyFromScreen` com `SetProcessDPIAware`) — imagens com dados da conta ficam só no scratchpad |
| Cores | Só `packages/ui/src/tokens.css` (+ mapeamento em `styles.css` `@theme inline`); `pnpm test` valida AA e paridade claro/escuro |
| `git push` trava | `git -c credential.helper= -c "credential.helper=!gh auth git-credential" push` |
| impeccable | Autorizado; `IMPECCABLE_NO_TELEMETRY=1`; `context` uma vez por sessão |
| React StrictMode | Efeitos rodam 2× na montagem: compare com o valor anterior |
| lightweight-charts: chip/overlay HTML | `updateAllViews` da **série** roda antes da escala; use **primitiva de painel** (`chart.panes()[0].attachPrimitive`) e chame `requestUpdate()` no `attached`; overlay precisa de `z-10` (canvas têm z-index) |
| Playwright `getByRole("table")` na tela do ativo | O lightweight-charts tem uma `<table>` interna: filtre pelo nome (`{ name: /Candles de/ }`) |
| Medir “antes” com `git stash` | O Vite serve a versão antiga para a aba aberta do investidor: avise antes ou meça num worktree |
| Tailscale serve | Já há serves de outros projetos (443, Funnel 10000): use `--https=8443` e nunca `serve reset` |
| Etiqueta de preço da biblioteca com fundo translúcido | `axisLabelColor` com alfa vira cor sólida: desenhe a etiqueta com a primitiva `AxisTag` e cor opaca (`mixHex`) |
| Aba do investidor “com a versão velha” | Vite HMR às vezes aplica só parte de uma troca no gráfico: peça **F5** antes de concluir que o código está errado |
| E2E contando requisições em dev | Com `AbortSignal`, o StrictMode cancela e refaz a 1ª busca: conte só depois que o polling começa |
| Troca em massa com regex | Conferir o resultado: um `try/catch` virou recursão dentro do próprio `whenAlive` (typecheck não pega) |
| Evidências no repo | Só dados sintéticos do E2E (`specs/evidence/README.md`); capturas da app real ficam no scratchpad |
| Login nos testes de integração | Use `signIn(app, database)` de `test-support.ts`; o limite do plugin (5/min) conta no **relógio real**: depois de 5+ logins no mesmo app, crie um app novo |
| E2E com login | O fixture já entra com `sessionOk`; para testar sem sessão use `mockSignedOut(page)`; `page.unroute(url)` sem handler remove **todos** os mocks da URL |
| App só mostra “Entrar” no PC | Falta senha: `pnpm auth:senha` (o investidor digita; nunca no chat). Esqueceu a senha ou ficou em espera: o mesmo comando destrava |
| Rodadas de teste concorrentes | Não rode `test:e2e`/`test:integration` em paralelo com outra rodada: dá falha falsa (`shell.spec`, integração); repita isolado antes de concluir |
| Portas | 5173 web dev · 3333 API · 3340 ponte MT5 · 5434 Postgres · **4180** preview do celular (planejado) · 4173 e 4800 são de outros projetos (não usar) |

## 5. Outra conta ou máquina
- Skills `to-spec`, `to-tickets`, `implement`, `grill-me`, `handoff`, `setup-matt-pocock-skills`: remover `disable-model-invocation` em `~/.claude/skills/*/SKILL.md` (ou o investidor chama com `/nome`).
- Windows novo: virtualização no BIOS + `wsl.exe --install --no-distribution` (Admin) + reiniciar (README).
- Preferências do investidor no `CLAUDE.md` (pt-BR; decisões em seleção com a recomendada; poupar tokens; `pnpm dev` sem falhas).

## 6. Skills sugeridas
`tdd` · `code-review` (2 subagentes em paralelo: Standards + Spec) · `ui-ux-pro-max` + `impeccable` (24 comandos; tela do ativo e paleta) · `handoff` (atualize **este** arquivo ao fim da sessão).

## 7. Economia de tokens
Leia só: `CLAUDE.md` → este arquivo → para A1/B: `packages/ui/src/{brand.ts,components/AppShell.tsx,tokens.css}`, `apps/web/{index.html,vite.config.ts}`, `e2e/tests/shell.spec.ts`; para C: [ADR-0011](../adr/0011-price-chart-mt5-bars.md), ticket 17, `apps/web/src/pages/asset/*`. Não releia briefing, tickets 09/34, R-03 nem pesquisa da XP.
