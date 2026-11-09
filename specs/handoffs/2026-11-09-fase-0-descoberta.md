# Handoff — Fase 0 (Descoberta) · 09/11/2026

## 1. Resumo
Fase 0 concluída **sem código de produção**. Foram produzidos: investigação XP Bolsa × Carteira, specs 000–100, ADR-0001..0006, backlog proposto (33 tickets em 7 épicos), `CLAUDE.md`, `GLOSSARY.md`, 8 subagentes, configuração das skills e este handoff. Nada foi publicado, commitado ou implantado.

## 2. Auditoria de skills (real)
| Skill do briefing | Instalada como | Situação inicial | Ação | Executada nesta sessão? |
|---|---|---|---|---|
| findskills | `find-skills` | habilitada | — | Não (catálogo auditado por leitura de `~/.claude/skills/*/SKILL.md`) |
| grillme | `grill-me` → `grilling` | `disable-model-invocation: true` | habilitada | Rodada de perguntas preparada (§6); aguardando respostas |
| to-spec | `to-spec` | bloqueada | habilitada | **Sim** → `docs/spec.md` |
| to-tickets | `to-tickets` | bloqueada | habilitada | **Sim**, até o passo 4 (proposta aguardando aprovação) |
| impeccable | `impeccable` 4.8.0 | habilitada | — | Parcial: referência `mode-operate.md` lida; launcher **não** executado (baixaria binário — exige aprovação) |
| ui-ux-pro-max | `ui-ux-pro-max` | habilitada | — | **Sim**: `search.py … --design-system` (resultado em `specs/070`) |
| implements | `implement` | bloqueada | habilitada | Não (sem implementação na Fase 0) |
| tdd | `tdd` | habilitada | — | Não (seams propostos em `specs/090` §1, aguardando confirmação) |
| code-review | `code-review` | habilitada | — | Não (não há diff de código; requer git) |
| handoff | `handoff` | bloqueada | habilitada | **Sim** (este arquivo + cópia em `%TEMP%`) |
| (pré-requisito) | `setup-matt-pocock-skills` | bloqueada | habilitada | **Sim** → `docs/agents/*.md` + bloco no `CLAUDE.md` (sem `triage`: rótulos omitidos) |

Habilitação feita removendo a linha `disable-model-invocation: true` de 6 `SKILL.md` em `~/.claude/skills`. Backup dos originais: `C:\Users\Jose\AppData\Local\Temp\claude\097971985a3613fa\ef8bc0fe-b70e-4f56-bbc1-5f6d7f4cd647\scratchpad\skills-backup\` (pasta temporária da sessão — copiar para local permanente se quiser preservar).

## 3. Comandos realmente executados
- Ambiente: `node -v` → v22.13.0 · `pnpm -v` → 9.12.0 · `docker --version` → 29.6.1 · `docker compose version` → v5.3.0 · `git --version` → 2.55.0. `claude` e `psql` não estão no PATH.
- `python ~/.claude/skills/ui-ux-pro-max/scripts/search.py "…" --design-system -p "Atlas Finance" --variance 3 --motion 2 --density 5 -f markdown`.
- Conferência decimal dos cenários (Python `decimal`, HALF_UP) → tabela DR-19.
- Validação de frontmatter dos 8 agentes → todos OK.
- **Nenhum teste de software foi executado** (não há código).

## 4. Pesquisa (fontes verificadas)
Ver [`specs/research/xp-quote-latency-investigation.md`](../research/xp-quote-latency-investigation.md). Principais achados:
- Sem fonte oficial que comprove “tempo real” na Carteira XP; sem API pública da XP para PF.
- Os números da Carteira batem com custo R$ 12,71; o % do dia (1,97%) aparenta usar o valor aplicado como base.
- H6: a lista Bolsa pode mostrar a cotação de BBDC3 também para BBDC3F (verificar no ticket 02).
- brapi Gratuito ~30 min / 15k req/mês; termos da brapi retornaram 404.

## 5. Decisões desta sessão
ADRs 0003–0006 propostos; 0001 e 0002 aceitos. Avaliação do plano por **fechamento**. Tracker local em `specs/`. Movimento-assinatura da UI: “Régua do Plano”.

## 6. Perguntas abertas (rodada de grilling, com recomendação)
1. **Q-G1** Confirmação de recuperação em R$ 13,40 = dois fechamentos oficiais consecutivos ≥ 13,40 + volume ≥ média de 20 pregões? ➡️ Sim.
2. **Q-G2** Reserva mínima de caixa após compra adicional = R$ 200,00? ➡️ Sim (20 × 13,40 = 268,00 deixa 223,60).
3. **Q-G3** Seams de teste = (1) domínio puro, (2) API com PostgreSQL real, (3) E2E Playwright? ➡️ Sim.
4. **Q-G4** Resultado do dia com base no valor do fechamento anterior (1,92%) e tooltip explicando o 1,97% da XP? ➡️ Sim.
5. **Q-G5** Backlog de 33 tickets aprovado (granularidade e dependências)? ➡️ Sim, publicar os arquivos individuais.
6. **Q-G6** Aceitar os defaults do briefing §8 (somente você; sem hospedagem; API gratuita atrasada e rotulada; homologar em iPhone + Chrome desktop; push só para eventos materiais; quiet hours 21h–8h; revisão do ChatGPT independente)? ➡️ Sim.
7. **Q-G7** Autorizar `git init` local (sem remoto, sem push) para versionar os artefatos? ➡️ Sim.
8. **Q-G8** Autorizar o launcher do `impeccable` a baixar seu binário quando for revisar os wireframes (ticket 01)? ➡️ Sim, só nesse momento.
Futuro (não bloqueante agora): cadastro/token na brapi (ticket 09); conta e nome do repositório GitHub privado (Fase 6).

### Respostas do investidor (09/11/2026, via seleção)
Todas as recomendações foram aceitas: Q-G1 sim (DR-11) · Q-G2 R$ 200,00 (DR-12) · Q-G3 três seams (090) · Q-G4 base no fechamento anterior + explicação (DR-07) · Q-G5 backlog aprovado e publicado · Q-G6 defaults §8 aceitos · Q-G7 `git init` + 1º commit local autorizado · Q-G8 launcher do `impeccable` autorizado **somente para o ticket 01**.

### Decisões posteriores (09/11/2026, tarde)
- Saldo não aplicado reconciliado para R$ 486,56 (−R$ 5,04, motivo pendente) após captura da XP às 13h02 (DR-02).
- Mantida a fonte gratuita; adicionado RF-17 “Atualizar agora” honesto. Replicar a Carteira XP (segundos) exigiria feed licenciado.
- Direção visual do protótipo: **Bula** (impeccable, seed:9fcfbc33329c9bb7); `PRODUCT.md` criado; telemetria do impeccable **não** enviada (`IMPECCABLE_NO_TELEMETRY=1`).

### Progresso após o handoff inicial (09/11/2026)
- **Ticket 02 concluído:** COTAHIST oficial 06/11 — BBDC3 13,03; BBDC3F 13,04 (brapi mostrava 13,06); H6 parcialmente confirmada; grade 10h–17h55 + call até 18h ([R-01](../research/2026-11-09-r01-cotahist-and-b3-schedule.md)).
- **Ticket 03 concluído:** notícias via CVM Dados Abertos IPE (semanal, ODbL) + entrada manual ([R-05](../research/2026-11-09-r05-news-sources.md), ADR-0007).
- **Ticket 01 entregue, aguardando aprovação:** `prototype/index.html` (9 cenários, 6 telas), `PRODUCT.md`, `DESIGN.md`, `.impeccable/design.json`, evidência em `specs/evidence/01-prototype/`. Verificado: sem estouro horizontal (120/120 e 42/42), detector impeccable `[]`, contraste ≥ 4,5:1. **Não** verificado: axe, leitor de tela real, iPhone físico.
- Git local: branch `fase-0-descoberta`, commits `45f2fed`, `1246c8e`, `ed35593`; **sem remoto**.

### Fase 2 — ticket 04 em andamento (09/11/2026, ~14h)
- Gate da Fase 1 **aprovado** (ticket 01 `done`).
- Monorepo criado: `apps/{web,api,worker}`, `packages/{config,contracts,database}`, Turborepo, TS 6.0.3, TypeORM 1.1.2 com EntitySchema, env via Node nativo + Zod ([ADR-0008](../adr/0008-toolchain-and-env.md)), README de onboarding.
- Verificado de verdade: `pnpm typecheck` 6/6; `pnpm lint` 0 problemas (bans do ADR-0002 testados com arquivo-sonda); `pnpm build` do web; teste de integração “health 503 com banco inacessível” verde, com mutação detectada.
- **Bloqueio:** Docker Desktop “Virtualization support not detected”. Diagnóstico só de leitura: virtualização ligada no firmware (`VirtualizationFirmwareEnabled=True`), mas `HypervisorPresent=False`; o WSL pede a “Plataforma de Máquina Virtual”. O investidor vai rodar `wsl.exe --install --no-distribution` como Administrador e reiniciar.
- **Ao retomar:** `docker desktop status` → `pnpm db:up` → `pnpm db:migrate` → `pnpm db:revert` → `pnpm db:migrate` → `pnpm test:integration` (os testes 200 e heartbeat **ainda não rodaram**) → `pnpm dev` e conferir a tela Status em http://127.0.0.1:5173 → skill `code-review` → commit → fechar ticket 04.
- Nota de TDD: a implementação do health foi escrita antes de o primeiro teste rodar em vermelho (Docker fora); compensado com teste de mutação. Registrar no code-review.

## 7. Próximos passos
Gate da Fase 1 depende só da aprovação do protótipo (ticket 01). Depois dele, o frontier passa a ser o **ticket 04** (esqueleto executável: pnpm/Turborepo, PostgreSQL em Docker, TypeORM, `/health`). Skills sugeridas: `tdd`, `implement`, `code-review`, `handoff`.

## 8. Riscos
Ver [`specs/015-risk-register.md`](../015-risk-register.md); os mais relevantes agora: RK-01 (dado atrasado lido como tempo real), RK-05 (termos da brapi), RK-09 (grade da B3).
