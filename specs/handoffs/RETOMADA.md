# RETOMADA — ponto de partida de qualquer sessão (sempre atualizado)

**Atualizado:** 10/11/2026 ~12h35 (fim da sessão 4) · **Repositório:** GitHub **privado** `josefralmeidaads/bbdc-monitor` · **Branch ativo:** `ticket/09-brapi` (enviado ao GitHub; **não** mesclado na `main`) · **Fase:** 3
Histórico (só se precisar): [2026-11-09-fase-0-descoberta.md](2026-11-09-fase-0-descoberta.md), [2026-11-09-retomada-ticket-04.md](2026-11-09-retomada-ticket-04.md).

## 1. Estado (não refazer nada disto)
- Tickets **01–06 done** · **09 (brapi) cancelado** · **34 (MT5) done** · **17 (tela do ativo) in-progress**: 17a–17d + A0 feitos, falta 17e (ver §2).
- **Sessão 4 (10/11, já no Git: `db6f65c`, `528113a`, `bbc4a48` + logo ainda sem commit, ver §2 D):**
  - **Hover do gráfico (A0) resolvido e medido** (1.900 barras × 303 movimentos, Chrome): 33,8 s → 5,0 s; JS 20,4 s → 0,45 s; tarefas longas 116 → 0; DOM 40.714 → 830 nós. Store externo (`asset/hover-store.ts`) lido só pelo `OhlcvReadout`; chart criado 1× (`applyOptions`/`setData`); série guarda o próprio tipo (troca de tipo não manda candle para a linha).
  - **Gráfico igual ao Home Broker:** eixo/crosshair com 4 casas, etiqueta “09/11 17:40”, linha do último preço **verde tracejada**, **linha da posição** no fechamento anterior com chip **“🗂 40 C | −R$ 4,00”** (ícone carteira, valor positivo sem “+”, sem o “×” de zerar) — resultado do dia **DR-07 no servidor** (`packages/domain/src/day-result.ts`, `GET /bars` → `position`; só conta compra de pregão anterior, `tradeDate`). Chip HTML posicionado por **primitiva de painel** (`PriceAnchor`), `z-10` acima dos canvas. A base do dia sempre entra na escala.
  - **Atraso do MT5 (pedido do investidor):** antes até ~60 s na tela do ativo. Agora worker grava cotação **e** barras a cada **2 s**; tela pede só o incremento `GET /bars?since=` a cada 2 s (histórico inteiro a cada 5 min); Início a cada 2 s. Medido: ponte = M1 da ponte sempre; API ~2 s atrás. Decisão registrada no ADR-0010.
  - **Tabela de dados** (`DataTable` em `packages/ui`): painel 8 px, cabeçalho/rodapé, separadores e hover suaves, ordenação por coluna (`compareDecimal`, sem float), paginação 20/50/100, badges translúcidos “▲ Alta/▼ Queda/= Estável”.
  - **Marca JFA (item A) feita:** selo no menu (desktop e celular), aba “<tela> · JFA · BBDC Monitor”, `favicon.svg`/`.ico`, `apple-touch-icon`, `manifest.webmanifest` com 192/512/maskable (gerar de novo: `cd e2e && node brand-icons.mjs`).
  - **Logo do Bradesco** ao lado do ticker (gráfico e tabela): `apps/web/public/logos/bbdc.svg`, símbolo do Wikimedia Commons (domínio público, marca registrada; origem em `public/logos/README.md`). Componente `apps/web/src/AssetLogo.tsx`.
  - **Celular via Tailscale** (decisão 10/11): `pnpm celular` ⇒ **https://desktop-i14mvfg.tail6c27c3.ts.net:8443** (só o tailnet do investidor, HTTPS, porta 8443); `pnpm celular:off` fecha. PC e iPhone conectados no tailnet `josefr.almeidaads@gmail.com`.
- Testes (saída real 10/11 ~12h30): `pnpm test` **223/223** · `test:integration` **32/32** · `test:mt5-bridge` **21/21** · `test:e2e` **130 + 2 pulados** · typecheck 10/10 · lint 0 · build ok · audit 0. Chunk do gráfico 58 KB gzip.
- **Decisões do investidor (não perguntar de novo):** compra 06/11/2026; caixa R$ 486,56; “Plano ainda não avaliado” até o 14; print da XP = `pnpm quote:manual <preço> "<dd/mm/aaaa hh:mm>"`; calendário fora de 2026 ⇒ parar e avisar; **MT5 sempre, brapi removida**; simulador XP basta; **leitura a cada 2 s** (10/11, substitui 5 s); nada de websocket de portais; **Início com nomes/ordem da XP**; gráfico ADR-0011 + **linha da posição como a XP** (sem botão de zerar); **paleta XP nos dois temas com a marca JFA**; **tema padrão Automático**; **celular por Tailscale + HTTPS**; **logo dos emissores do Wikimedia Commons** (nunca da XP).

## 2. Próximo trabalho (frontier) — nesta ordem
**D0. Commit da logo do Bradesco** (`apps/web/public/logos/*`, `apps/web/src/AssetLogo.tsx`, `AssetPage.tsx`, `e2e/tests/asset.spec.ts`, este arquivo) e push — confirmar com o investidor (seleção) se ele não pedir.
**S. Segurança do tailnet (só avisar/ajudar, o investidor faz no painel):** (1) a máquina **iluminar** (outra conta, membro do tailnet) alcança o PC pela regra padrão: sugerir ACL `{"action":"accept","src":["autogroup:member"],"dst":["autogroup:self:*"]}` sem apagar `nodeAttrs` de `funnel`; (2) já existia, de outro projeto, um **Funnel público** `:10000/publico → 127.0.0.1:3333/publico` — a 3333 é a API do BBDC (hoje sem rota `/publico`, então não expõe a carteira, mas as portas colidem). Não mexer nos `serve` de outros projetos (443 → 4173, 10000).
**A1. Design system da XP no JFA com shadcn/ui + Radix (pedido 10/11).** Ainda **não instalados** (só `lucide-react` 1.60.0). Pedir aprovação (seleção) para instalar Radix/shadcn (`class-variance-authority`, `tailwind-merge`, `clsx`) com versões exatas ≥ 2 semanas; Lucide segue. Componentes no `packages/ui`: `Select` (tempo do candle), `ToggleGroup` (tipos de gráfico), `Tooltip`, `Toggle` (Custo médio), `Card/Panel`. `DataTable` e `Badge` já existem (reaproveitar o visual). Registrar em `DESIGN.md` + tokens.
**B. Conferência visual da paleta** (Início, Ativo e Configurações em escuro e claro) e ajustes; incluir a logo também na Início se o investidor quiser (hoje só Ativo).
**C. 17e:** `impeccable` (`critique`, `audit`, `polish`, `adapt` na tela do ativo; `context` uma vez, `IMPECCABLE_NO_TELEMETRY=1`) + `ui-ux-pro-max`; depois `code-review` (Standards + Spec) de 17a–17e + A0 + paleta + tema + tabela; fechar o ticket 17.
**D. Git:** perguntar (seleção) antes de mesclar `ticket/09-brapi` na `main`.
**E. Depois:** 13 (resultado do dia na Início: o cálculo DR-07 **já existe** em `computeDayResult` e no `GET /bars`; falta o cartão/tooltip e a tabela de cenários; a XP mostra o % sobre o valor aplicado), 19 (login — **antes** de deixar o celular ligado o dia todo), 07, 08, 10.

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
pnpm test && pnpm test:integration && pnpm test:mt5-bridge && pnpm test:e2e      # esperado 196, 28, 21 e 115 (+1 pulado)
pnpm mt5:setup                        # só se apps/mt5-bridge/.venv não existir (máquina nova)
```
**Rotina do investidor a cada pregão:** abrir o MetaTrader 5 (reconecta sozinho no `XPMT5-DEMO`) → `pnpm dev` → `localhost:5173`. Início: “MetaTrader 5: conectado desde …”; Ativo BBDC3: candles. MT5 lido das 10h às 18h30 (5 s; barras a cada 30 s); fora disso, último fechamento. **Depois de mudar código da ponte (`apps/mt5-bridge`), o `pnpm dev` precisa ser reiniciado** (Python não recarrega sozinho; API/worker/web recarregam).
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

## 5. Outra conta ou máquina
- Skills `to-spec`, `to-tickets`, `implement`, `grill-me`, `handoff`, `setup-matt-pocock-skills`: remover `disable-model-invocation` em `~/.claude/skills/*/SKILL.md` (ou o investidor chama com `/nome`).
- Windows novo: virtualização no BIOS + `wsl.exe --install --no-distribution` (Admin) + reiniciar (README).
- Preferências do investidor no `CLAUDE.md` (pt-BR; decisões em seleção com a recomendada; poupar tokens; `pnpm dev` sem falhas).

## 6. Skills sugeridas
`tdd` · `code-review` (2 subagentes em paralelo: Standards + Spec) · `ui-ux-pro-max` + `impeccable` (24 comandos; tela do ativo e paleta) · `handoff` (atualize **este** arquivo ao fim da sessão).

## 7. Economia de tokens
Leia só: `CLAUDE.md` → este arquivo → para A1/B: `packages/ui/src/{brand.ts,components/AppShell.tsx,tokens.css}`, `apps/web/{index.html,vite.config.ts}`, `e2e/tests/shell.spec.ts`; para C: [ADR-0011](../adr/0011-price-chart-mt5-bars.md), ticket 17, `apps/web/src/pages/asset/*`. Não releia briefing, tickets 09/34, R-03 nem pesquisa da XP.
