# BBDC Monitor

PWA privado e single-user de apoio à decisão para acompanhar um plano de investimento em BBDC3. Não executa ordens e não acessa a conta da corretora. Contexto completo: [`CLAUDE.md`](CLAUDE.md), [`specs/README.md`](specs/README.md).

## Pré-requisitos
| Ferramenta | Versão | Observação |
|---|---|---|
| Node.js | 22.13+ (`.nvmrc`) | `nvm use` / `fnm use` |
| pnpm | 9.12.0 (`packageManager`) | `corepack enable` ou instalação manual |
| Docker Desktop (Windows/macOS) ou Docker Engine (Linux) | com Compose v2 | **Windows:** precisa da “Plataforma de Máquina Virtual” habilitada (veja abaixo) |

### Windows: habilitar a virtualização para o Docker
Se o Docker Desktop mostrar *“Virtualization support not detected”*: abra o **PowerShell como Administrador**, rode `wsl.exe --install --no-distribution`, reinicie o computador e abra o Docker Desktop de novo. A virtualização também precisa estar ligada no BIOS/UEFI (Intel VT-x / AMD-V).

## Primeira execução
```bash
pnpm install
cp .env.example .env        # Windows PowerShell: Copy-Item .env.example .env  — depois troque a senha local
pnpm db:up                  # PostgreSQL 17 em Docker, só em 127.0.0.1:5434 (POSTGRES_PORT; cria também o banco bbdc_test)
pnpm db:migrate             # aplica as migrations (pnpm db:revert desfaz a última)
pnpm db:seed                # carteira inicial: 40 BBDC3 (R$ 508,40), orçamento e caixa R$ 486,56 (idempotente)
pnpm quote:manual 13,43 "09/11/2026 16:51"   # opcional: cotação observada (fonte MANUAL, horário de São Paulo)
pnpm mt5:setup              # uma vez por máquina: ambiente Python da ponte MetaTrader 5 (fonte padrão de cotação)
pnpm dev                    # web (http://127.0.0.1:5173) + API (http://127.0.0.1:3341; a 3333 é do ZELO_SECURITY_IA) + worker
```
Com o banco desligado, `pnpm dev` avisa no terminal e sobe mesmo assim: `GET /api/v1/health` responde **503** com uma mensagem amigável até o PostgreSQL voltar.

## Cotação em segundos com o MetaTrader 5 (opcional, ADR-0010)
Precisa de conta numa corretora B3 com MT5 (**nunca a XP**) e do MT5 aberto e logado neste PC durante o pregão.
1. MT5: **Arquivo → Abrir uma conta** → busque a corretora → “Conectar-se a uma conta de negociação existente” → login/senha/servidor enviados pela corretora. A senha fica só no MT5.
2. Confira na aba **Diário** a linha “authorized on …” e adicione **BBDC3** e **BBDC3F** em *Observação do Mercado → Símbolos*. O botão **Algotrading não é necessário** (o app só lê).
3. Uma vez: `pnpm mt5:setup` (cria `apps/mt5-bridge/.venv` com `MetaTrader5==5.0.6231`).
4. No `.env`, `MT5_ENABLED=true`. A cada pregão: MT5 aberto e logado → `pnpm dev` (sobe web, API, worker **e a ponte**, porta 3340, só 127.0.0.1). `pnpm mt5:bridge` sobe só a ponte, se preferir outro terminal; o `pnpm dev` detecta e não duplica.
5. A Início mostra “MT5 · corretora” e o status “MetaTrader 5: conectado”. Se o horário do tick aparecer 3 h errado, ajuste `MT5_SERVER_UTC_OFFSET_HOURS`.

## Comandos
| Comando | O que faz |
|---|---|
| `pnpm dev` | Checa Node/.env/PostgreSQL e sobe web, API e worker com recarga automática (Turborepo) |
| `pnpm typecheck` | TypeScript estrito em todos os pacotes |
| `pnpm lint` | ESLint com regras de tipo; bloqueia Prisma e TypeORM fora de `packages/database` |
packages/ui         design system Atlas Finance (tokens, preset Tailwind 4, componentes)
e2e/            testes Playwright + axe
| `pnpm test` | Testes unitários (sem banco) |
| `pnpm test:integration` | Testes de integração com o banco `bbdc_test` (exige `pnpm db:up`) |
| `pnpm test:e2e:csp` | E2E contra o **build** com a CSP estrita do celular (preview na 4181, build em `apps/web/dist-csp`); falha em qualquer violação (ticket 38). Rodar isolado |
| `pnpm test:e2e` | E2E Playwright + axe no Google Chrome instalado (sobe só o web; API mockada) |
| `pnpm build` | Build do web (Vite) |
| `pnpm db:up` / `pnpm db:down` | Liga/desliga o PostgreSQL em Docker |
| `pnpm db:migrate` / `pnpm db:revert` | Aplica / desfaz a última migration |
| `pnpm db:seed` | Grava a carteira inicial (compra de 40 BBDC3 em 06/11/2026, orçamento, saldo inicial e reconciliação −R$ 5,04); rodar de novo não duplica |
| `pnpm quote:manual <preço> "<dd/mm/aaaa hh:mm>"` | Registra uma cotação de BBDC3 digitada por você (fonte MANUAL); o horário é obrigatório e vira o horário do negócio |
| `pnpm quote:fake [13.28]` | Registra uma cotação de teste (fonte FAKE; preço com ponto, padrão `13.28`) — só para dev; a API só a usa com `ALLOW_FAKE_QUOTES=true` no `.env` |

## Estrutura
```
apps/web        React + Vite + React Router 7 (AppShell; Início com plano, posição e caixa; demais telas provisórias)
apps/api        Fastify — GET /api/v1/health, GET /api/v1/portfolio
apps/worker     heartbeat + leitura do MT5 a cada 2 s no pregão (ADR-0010) + quote:fake/quote:manual
packages/domain     regras puras com decimal.js (computePortfolio, parseManualQuote, calendário B3, classifyFreshness, porta MarketDataProvider)
packages/testing    FakeProvider e fixtures de teste
packages/config     carregamento do .env (Node nativo) + validação Zod
packages/contracts  schemas Zod dos contratos HTTP
packages/database   TypeORM 1.x (EntitySchema), DataSource, migrations, runner
infra/          docker-compose do PostgreSQL
scripts/        preflight do dev e ferramentas de evidência (capture.sh)
prototype/      protótipo estático aprovado (ticket 01)
specs/          specs, ADRs, tickets, handoffs, evidências
```
Decisões de ferramentas: [ADR-0008](specs/adr/0008-toolchain-and-env.md).
