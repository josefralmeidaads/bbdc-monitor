# RETOMADA — ponto de partida de qualquer sessão (sempre atualizado)

**Atualizado:** 10/11/2026 ~11h40 (fim da sessão 3) · **Repositório:** GitHub **privado** `josefralmeidaads/bbdc-monitor` · **Branch ativo:** `ticket/09-brapi` (enviado ao GitHub; **não** mesclado na `main`) · **Fase:** 3
Histórico (só se precisar): [2026-11-09-fase-0-descoberta.md](2026-11-09-fase-0-descoberta.md), [2026-11-09-retomada-ticket-04.md](2026-11-09-retomada-ticket-04.md).

## 1. Estado (não refazer nada disto)
- Tickets **01–06 done** · **09 (brapi) cancelado** (brapi removida do código; MT5 = fonte padrão, ADR-0010) · **34 (MT5) done** (medição 10/11: simulador `XPMT5-DEMO` = Home Broker da XP ao segundo; ponte usa o último tick de **negócio**, pega o leilão das 18:05) · **17 (tela do ativo) in-progress**: 17a–17d feitos, falta 17e (ver §2).
- **Funcionando em 10/11 11h30** (validado contra prints da XP): `pnpm dev` = web 5173 + API 3333 + worker + ponte MT5 3340. Início com as linhas do cartão da XP (Quantidade · Preço médio R$ 12,71 · Preço atual · Posição · Resultado total · Valor aplicado R$ 508,40), preço do MT5 a cada 5 s; caixa R$ 486,56 = XP. **Ativo BBDC3**: gráfico estilo Home Broker (candle 1 min padrão, pregões emendados, “BBDC3 13,46 ▲0,30%” = XP), barras M1 do MT5 gravadas pelo worker (`quote_bars`, 1ª carga 7 dias).
- Testes (saída real 10/11): `pnpm test` **196/196** · `test:integration` **28/28** · `test:mt5-bridge` **21/21** · `test:e2e` **115 + 1 pulado** · typecheck 10/10 · lint 0 · build ok · audit 0. Bundle: gráfico em chunk lazy (57 KB gzip).
- **Decisões do investidor (não perguntar de novo):** compra 06/11/2026; caixa R$ 486,56; “Plano ainda não avaliado” até o 14; print da XP = `pnpm quote:manual <preço> "<dd/mm/aaaa hh:mm>"`; calendário fora de 2026 ⇒ parar e avisar; **MT5 sempre, brapi removida**; simulador XP basta (real `XPMT5-PRD` só se atrasar); atualização 5 s; nada de websocket de portais; **Início com nomes/ordem da XP**; **gráfico: barras do MT5 gravadas pelo worker, `lightweight-charts@5.2.1`, tipos candle (padrão)/linha/área/barras, legenda que ensina (leigo→trader)** ([ADR-0011](../adr/0011-price-chart-mt5-bars.md)); **paleta estilo Home Broker XP nos dois temas com a marca JFA** (selo amarelo “JFA” + “BBDC Monitor”, aba “JFA · BBDC Monitor”, ícone do PWA com o selo; nunca logo/nome/fonte da XP); **tema padrão Automático** (segue o aparelho; sem tema do aparelho, escuro 18h–6h) — ADR-0009 atualizado.

## 2. Próximo trabalho (frontier) — nesta ordem
**A0. Hover do gráfico leve e suave como o Home Broker (pedido 10/11 11h25; o investidor vai mandar mais prints para ajustes finos).** Diagnóstico já feito (não refazer): em `apps/web/src/pages/asset/AssetPage.tsx` o `onHover={setHovered}` guarda a barra do cursor no **estado da página** ⇒ cada movimento do mouse re-renderiza a página inteira, inclusive a **tabela com todas as barras** (1 min × 5 dias ≈ 1.900 linhas × 6 células, montada mesmo com o `<details>` fechado). Plano (TDD/E2E + medir antes/depois com Performance do Chrome ou `PerformanceObserver` de long tasks):
  1. Tirar o estado do hover da página: componente `OhlcvReadout` isolado (store externo mínimo com `useSyncExternalStore`, ou ref + escrita direta no DOM), atualizado por `requestAnimationFrame` (no máximo 1×/quadro) e só quando a barra muda.
  2. Tabela: renderizar só com o `<details>` aberto (`onToggle`) e limitar/virtualizar (ex.: últimas 200 barras + “ver mais”); `memo` na legenda e no rodapé; `useMemo` no `summary` e no `Map` de barras.
  3. `PriceChart`: não recriar o chart quando só o tema/tipo muda — usar `applyOptions`/trocar a série; `setData` só quando `bars` muda (hoje o efeito recria tudo).
  4. Crosshair como a XP: linha horizontal sólida clara com etiqueta de preço com 4 casas (13,5894), etiqueta de data/hora “09/11 17:40” no eixo; linha do último preço verde com etiqueta; **linha de referência do dia no fechamento anterior (13,42) com chip “40 · +R$ 3,60”** (= resultado do dia, ticket 13: `GET /bars` já tem `quote.previousClose`; calcular no servidor com `decimal.js`).
  5. Corrigir texto da legenda: a linha do custo agora é **amarela** (`--link`), não “azul”; volume ficou quase invisível (subir opacidade para ~0,35 e altura 12–15%).
**A1. Design system da XP no JFA com shadcn/ui + Radix (pedido 10/11).** Ainda **não instalados** (só `lucide-react` 1.60.0). Pedir aprovação (seleção) para instalar Radix primitives/shadcn (`@radix-ui/react-*` via `shadcn` CLI, `class-variance-authority`, `tailwind-merge`, `clsx`) com versões exatas ≥ 2 semanas; ícones: manter **Lucide** (já no projeto) — Phosphor só se o investidor preferir. Componentes no `packages/ui` (ADR-0009): `Select` (tempo do candle), `ToggleGroup` (tipos de gráfico, substitui o radiogroup manual), `Tooltip` (ícones), `Toggle` (Custo médio), `Card/Panel` (painéis estilo XP: cantos 8–12 px, borda sutil, cabeçalho com selo), botões amarelos (`--primary`) e chips verde/vermelho como “C/V” da XP **sem ordens** (o app nunca negocia). Estudar o Home Broker pelos prints (espaçamentos, tipografia, tamanhos) e registrar o design system em `DESIGN.md` + tokens.
**A. Marca JFA (decidida, ainda NÃO feita; pode ir junto do A1).** **Inclui o favicon (pedido 10/11):** `favicon.svg` com o selo “JFA” (quadrado arredondado amarelo `#FFC709`, letras `#1a1300`, legível em 16×16), mais `favicon.ico` 32×32, `apple-touch-icon.png` 180×180 e os ícones do manifest (192/512 + maskable) gerados do mesmo SVG; `<link rel="icon">` no `apps/web/index.html`; E2E confere o `href` do ícone e o manifest. TDD com E2E primeiro (`e2e/tests/shell.spec.ts`: selo “JFA” visível no menu desktop e mobile, `document.title` = “JFA · BBDC Monitor”, axe). Arquivos: `packages/ui/src/brand.ts` (`APP_NAME`; criar `BRAND_MARK = "JFA"`), cabeçalho do `packages/ui/src/components/AppShell.tsx` (selo quadrado `bg-primary text-on-primary` + nome), `apps/web/index.html` (`<title>`), manifest do PWA em `apps/web/vite.config.ts` (name/short_name) e ícones em `apps/web/public/` (gerar SVG/PNG com o selo; conferir tamanhos que o manifest já lista).
**B. Conferência visual da paleta nova** (já aplicada em `tokens.css`, contraste AA passou): capturar Início, Ativo e Configurações em escuro e claro (Playwright, ver §4 “Capturas da app real”) e ajustar o que destoar (item ativo do menu, botões `--primary` agora amarelos).
**C. 17e:** `impeccable` (`critique`, `audit`, `polish`, `adapt` na tela do ativo; rodar `context` uma vez, `IMPECCABLE_NO_TELEMETRY=1`) + `ui-ux-pro-max`; depois `code-review` (Standards + Spec) de 17a–17e + paleta + tema; fechar o ticket 17.
**D. Git:** perguntar (seleção) antes de mesclar `ticket/09-brapi` na `main`.
**E. Depois:** 13 (resultado do dia: a XP mostra R$ 5,60 (1,10%) = 40 × (13,56 − 13,42); `GET /bars` já devolve `quote.previousClose`), 07 (painel Transparência), 08 (status do mercado; 2027 quando a B3 publicar), 10 (COTAHIST).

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

## 5. Outra conta ou máquina
- Skills `to-spec`, `to-tickets`, `implement`, `grill-me`, `handoff`, `setup-matt-pocock-skills`: remover `disable-model-invocation` em `~/.claude/skills/*/SKILL.md` (ou o investidor chama com `/nome`).
- Windows novo: virtualização no BIOS + `wsl.exe --install --no-distribution` (Admin) + reiniciar (README).
- Preferências do investidor no `CLAUDE.md` (pt-BR; decisões em seleção com a recomendada; poupar tokens; `pnpm dev` sem falhas).

## 6. Skills sugeridas
`tdd` · `code-review` (2 subagentes em paralelo: Standards + Spec) · `ui-ux-pro-max` + `impeccable` (24 comandos; tela do ativo e paleta) · `handoff` (atualize **este** arquivo ao fim da sessão).

## 7. Economia de tokens
Leia só: `CLAUDE.md` → este arquivo → para A0: `apps/web/src/pages/asset/{AssetPage,PriceChart}.tsx` e `e2e/tests/asset.spec.ts`; para A/A1/B: `packages/ui/src/{brand.ts,components/AppShell.tsx,tokens.css}`, `apps/web/{index.html,vite.config.ts}`, `e2e/tests/shell.spec.ts`; para C: [ADR-0011](../adr/0011-price-chart-mt5-bars.md), ticket 17, `apps/web/src/pages/asset/*`. Não releia briefing, tickets 09/34, R-03 nem pesquisa da XP.
