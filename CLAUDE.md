# CLAUDE.md — BBDC Monitor

PWA **privado, single-user** de apoio à decisão para acompanhar **40 BBDC3** (compradas via fracionário BBDC3F) dentro de um plano de 3–6 meses. UI e documentação funcional em **pt-BR**; código, identificadores e contratos em **inglês**. Briefing completo: `CLAUDE_MASTER_BBDC_MONITOR_TYPEORM_XP_COMPLETO.md` (seções 0–13 cumulativas).

## Antes de agir (toda sessão)
1. Ler este arquivo e **`specs/handoffs/RETOMADA.md`** (o Prompt Mestre do Conselheiro, complementar, está em `docs/prompt-mestre-conselheiro.md`) (estado atual, próximo ticket e armadilhas; sempre atualizado); depois só o ticket ativo em `specs/tickets/issues/` e o que ele citar.
2. Para regra financeira ou de alerta: `specs/030-domain-and-financial-rules.md`, `GLOSSARY.md` e os ADRs da área.
3. Ao terminar: atualizar ticket, matriz em `specs/README.md`, ADR/glossário se a decisão mudou e o handoff se a fase mudou.

## Prioridade do produto
O app existe para **cumprir o plano do investidor**, não para copiar o home broker. Default **MANTER**; rótulos `MANTER | AVALIAR_COMPRA | AVALIAR_VENDA | REVISAR_RISCO | DADOS_INSUFICIENTES` são triagem, **nunca ordens**. Decisões de compra/venda usam preço de **fechamento**; intradiário atrasado gera só eventos preliminares.

## Fonte de verdade financeira
**75 BBDC3** (livro, tela Histórico — ticket 11): 40 compradas em 06/11/2026 no fracionário por **R$ 508,40** (lançamento inicial) + 35 BBDC3F em 11/11/2026 10:05:30 a R$ 13,54 = **R$ 473,90** (lançadas pelo investidor no app; taxas a conferir pela nota) · custo total **R$ 982,30** · custo médio **R$ 13,10** (13,097333) — **nunca** o médio da XP (12,65 antes de liquidar a 1ª compra; 12,71 até liquidar a 2ª em 13/11) · orçamento R$ 1.000,00 · saldo não aplicado **R$ 12,66** (491,60 inicial − 5,04 da reconciliação de 09/11, motivo a identificar, DR-02 − 473,90). Mudanças só por **lançamentos** com conferência e auditoria (estorno, nunca edição; o banco recusa UPDATE/DELETE nos livros). Resultado do dia = **DR-07 v2** (spec 030). Dinheiro em `decimal.js` + `NUMERIC`; JSON com string decimal; nunca `float`.

## Decisões imutáveis
- **TypeORM + PostgreSQL. Prisma é proibido** (ADR-0002). `synchronize: false`; migrations revisadas; TypeORM só em `infrastructure`.
- Fastify + Zod + OpenAPI; pnpm workspaces + Turborepo; React + Vite (Preact só após prova — ADR-0001).
- Cotações sempre com fonte, `marketTimestamp`, idade e `dataQuality` (ADR-0006). **Proibido rotular como “ao vivo/tempo real” qualquer dado sem contrato e medição** (`isRealtimeVerified` é `false` no MVP). Timestamp ausente ⇒ “NÃO INFORMADO”, nunca “0s”.
- Provedores: **MetaTrader 5 da corretora do investidor = fonte padrão** (brapi removida em 10/11/2026: carimbava horário novo em preço velho), B3 COTAHIST (fechamento oficial) e entrada manual (ADR-0005). MT5, nunca a XP (ADR-0010: ponte local `apps/mt5-bridge`, só leitura, só 127.0.0.1; **o investidor autorizou em 09/11/2026 logar a própria conta XP no terminal MT5 dele** — login e senha digitados só no MT5, de preferência a **senha de investidor (somente leitura)**; o app só lê cotação pela biblioteca oficial `MetaTrader5`, nunca recebe credencial, nunca envia ordem e nunca lê dados da conta). **Nenhuma integração com a XP.**

## Proibições e aprovação humana
- Nunca: credenciais XP **no app** (código, `.env`, banco, logs, chat), ordens automáticas, scraping/engenharia reversa/captura de tráfego da XP, reutilização de tokens/cookies, bypass de licença.
- **Pedir aprovação antes de:** criar repositório remoto ou fazer push, deploy, contratar ou cadastrar em serviços (inclui tokens de provedores de cotação), gastos, instalar pacotes/binários de fonte desconhecida, ações destrutivas (drop, reset, `rm -rf`, force push).
- Segredos só em `.env` do servidor (nunca `VITE_*`, nunca no Git). Logs e evidências sem tokens, cookies ou PII.

## Mapa do monorepo (existem hoje: apps/web, apps/api, apps/worker, packages/config, packages/contracts, packages/database, packages/domain, packages/testing, packages/ui, e2e; o resto é planejado)
```
apps/web        React + Vite + PWA (vite-plugin-pwa), TanStack Query, shadcn/ui + Radix, lightweight-charts (gráfico financeiro, ADR-0011; Recharts só para gráficos não financeiros — ainda não instalado)
apps/api        Fastify: presentation → application → infrastructure (TypeORM, providers, push)
apps/worker     coleta de cotações, avaliação do plano, entrega de push (advisory locks)
packages/domain     regras puras (portfolio math, freshness, plan evaluation, dedup) — sem ORM
packages/contracts  schemas Zod, DTOs, erros públicos
packages/ui         tokens Atlas Finance + preset Tailwind 4 + componentes (ADR-0009)
packages/config     env (Node nativo + Zod); presets TS/ESLint
packages/testing    fixtures (inclui specs/research/fixtures)
e2e/            Playwright (Chrome local) + axe — `pnpm test:e2e`
infra/          docker-compose (PostgreSQL), scripts
specs/          specs, ADRs, tickets, handoffs, evidence
docs/           brief/spec (síntese), docs/agents (config das skills)
```

## Comandos (Windows, Node 22.13, pnpm 9.12.0)
Validados em 09/11/2026 (saída real no ticket 04): `pnpm install`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test` (464/464, 12/11/2026), `pnpm db:up`, `pnpm db:migrate`, `pnpm db:revert`, `pnpm test:integration` (87/87, 12/11/2026; usa o Docker do PostgreSQL), `pnpm test:e2e:csp` (ticket 38: build em `apps/web/dist-csp` + preview na 4181 com a CSP estrita do celular; 242 + 4 pulados, 12/11/2026; rodar isolado; build com `--mode e2e`, que inclui a sonda do gráfico), `pnpm test:e2e` (234 + 4 pulados, 12/11/2026; usa o Chrome instalado e sobe só o web), `pnpm dev` (web :5173, API :3341 (nunca 3333: é do ZELO_SECURITY_IA, Funnel `/publico`), worker), `pnpm audit --prod` (0 vulnerabilidades). PostgreSQL local na porta **5434** (5432/5433 são de outros projetos).
Backup (ticket 29): `pnpm db:backup` (dump conferido por restauração em banco limpo, 14 cópias em `BACKUP_DIR` = `../BBDC_BACKUPS`, fora do repo; o worker faz 1×/pregão sozinho), `pnpm db:restore [arquivo]` (no descartável `bbdc_restore`; `--to-dev` só num banco vazio), `pnpm bars:check [pregões]` (banco × MT5, só leitura), `pnpm bars:fold-auction [--aplicar]` (ticket 43: soma leilão separado gravado; simula por padrão; aplica só se igual ao histórico do MT5, com backup), `pnpm bars:backfill AAAA-MM-DD [--aplicar --impressao <sha256 da simulação>]` (12/11: insere SÓ candles ausentes de um pregão anterior a hoje; INSERT puro numa transação com o registro `bars.backfill`; simula por padrão e imprime a impressão digital; usado uma vez em 03/11, com autorização — nunca repetir sem nova autorização). Carteira (ticket 06): `pnpm db:seed` (idempotente), `pnpm quote:manual 13,43 "09/11/2026 16:51"` (fonte MANUAL, horário de São Paulo), `pnpm quote:fake [13.28]` (só dev; exige `ALLOW_FAKE_QUOTES=true`). MT5 (ADR-0010): `pnpm mt5:setup` (venv Python, uma vez por máquina), MT5 ligado por padrão, cotação e barras lidas a cada 2 s no pregão (`MT5_ENABLED=false` desliga) ⇒ `pnpm dev` sobe também a ponte (`apps/mt5-bridge/dev.mjs`, nunca derruba os outros serviços); `pnpm mt5:bridge` avulso; `pnpm test:mt5-bridge` (24/24). Login (ticket 19): `pnpm auth:senha` define/troca a senha (o investidor digita no terminal; só o hash Argon2id vai ao banco; também destrava a espera). Celular (Tailscale, só o tailnet do investidor, HTTPS :8443): **sobe com o próprio `pnpm dev`** (`apps/web/phone-dev.mjs`, decisão de 10/11/2026: um comando só) — `vite build --watch` + `vite preview` em 127.0.0.1:4180 (CSP estrita; ADR-0012), nunca o dev; código novo chega sozinho (F5 no celular); Ctrl+C desliga a 8443; `PHONE_ENABLED=false` no `.env` deixa só o PC. Ordem de primeira execução em `README.md`.
Capturas/medições de layout: `scripts/evidence/capture.sh` (use `VTB=12000` quando a página esperar rede lenta).

## Preferências do investidor
Responder em **pt-BR**. Decisões: perguntar em **formato de seleção** (AskUserQuestion) indicando a opção **recomendada**. Commits locais ao fim de cada ticket são permitidos. Remoto: GitHub **privado** `josefralmeidaads/bbdc-monitor` (criado com aprovação em 09/11/2026); confirmar com o investidor antes de cada push; nunca force-push nem tornar público. Deploy/gastos/cadastros nunca sem aprovação.

## Qualidade
- **TDD** (skill `tdd`) nos seams acordados para cálculo financeiro, frescor, alertas, dedup, contratos e autorização. Valores esperados vêm da tabela DR-19 e de exemplos independentes, nunca recalculados como o código faz.
- Revisão com a skill `code-review` antes de concluir cada ticket.
- **Não declarar comandos, testes ou ferramentas como executados sem saída real.** Se algo falhou ou foi pulado, dizer.
- Commits: Conventional Commits em inglês (`feat(portfolio): …`), somente quando o investidor pedir; nunca push sem autorização.
- Nomes: `camelCase` em TS, `snake_case` no banco, termos do `GLOSSARY.md`.

## Subagentes (`.claude/agents/`)
`product-analyst`, `solution-architect`, `frontend-ui-engineer`, `backend-domain-engineer`, `market-data-engineer`, `qa-e2e-engineer`, `security-reviewer`, `devops-engineer`, `independent-reviewer` (só `Read, Grep, Glob`: revisor isolado por configuração). O agente principal decide e integra; dois agentes nunca editam o mesmo arquivo ao mesmo tempo; implementador e revisor são agentes diferentes; subagentes não substituem testes reais.

## Revisão e auditoria externa
Protocolo oficial: `docs/agents/review-protocol.md` (papéis do Claude Code, revisores locais, ChatGPT e investidor; gravidade única **P0–P3**; vereditos; regras contra ciclos). Revisores sempre leem `specs/review/locked-decisions.md` e não reabrem decisão sem fato novo. Relatório no modelo `specs/review/TEMPLATE.md`, salvo conforme `specs/review/reports/README.md`. **Veredito de revisão nunca autoriza** commit, push, merge, deploy, migration ou escrita no banco. Ferramentas locais (sem rede, sem API paga): `pnpm review:packet` (pacote sanitizado, fail-closed, fora do repo), `pnpm review:check` (valida a resposta do ChatGPT) e `pnpm test:review`; contrato em `specs/review/schema/`.

## Fluxo de skills
`find-skills` → `grill-me`/`grilling` (só bloqueios) → `to-spec` → `ui-ux-pro-max` + `impeccable` → `to-tickets` → `tdd` + `implement` → `code-review` → `handoff`.

## Agent skills

### Issue tracker

Markdown local em `specs/` (spec de síntese em `docs/spec.md`; tickets em `specs/tickets/`). See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `GLOSSARY.md` na raiz e ADRs em `specs/adr/`. See `docs/agents/domain.md`.
