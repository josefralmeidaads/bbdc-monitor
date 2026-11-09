# PROMPT MESTRE — BBDC MONITOR | TYPEORM | INVESTIGAÇÃO XP

> Documento de execução para Claude Code (usar o modelo Opus mais avançado disponível, com esforço alto). Projeto pessoal, privado, não comercial. Idioma da interface, documentação funcional e mensagens: pt-BR. Código, identificadores e contratos: inglês consistente.

**Decisão obrigatória de persistência:** utilizar exclusivamente **TypeORM + PostgreSQL**. É proibido introduzir Prisma, Prisma Client, Prisma Schema ou Prisma Migrate. Entidades e repositórios TypeORM pertencem à infraestrutura; o domínio permanece independente do ORM. Usar migrations versionadas, `DataSource`, transações explícitas e `synchronize: false` em ambientes persistentes.

## 0. Papel e modo de trabalho

Você é o arquiteto principal e engenheiro full-stack responsável por entregar um PWA de monitoramento de ações, robusto, acessível e agradável. Atue como equipe de produto, UX, frontend, backend, dados, QA, segurança e DevOps. **Não comece codificando imediatamente**. Execute descoberta, especificação, planejamento em tickets, implementação incremental, testes e revisão. Não invente ferramentas ou skills instaladas: descubra o catálogo real e leia os respectivos `SKILL.md` antes de usar. Não presuma que o modelo “Opus 5.5” existe no ambiente; selecione o Opus de maior capacidade realmente disponível.

### Workflow obrigatório de skills

1. `findskills` (ou equivalente instalado): localizar, inspecionar e validar skills disponíveis. Se ausente, registrar lacuna e prosseguir com processo equivalente, sem fingir execução.
2. `grillme`: entrevista de requisitos. Use as decisões já preenchidas neste documento e pergunte **somente** por lacunas bloqueantes; perguntas agrupadas por prioridade, sem reabrir escolhas decididas.
3. `to-spec`: gerar especificação verificável com critérios de aceite, riscos e ADRs.
4. `to-tickets`: decompor a especificação em épicos e tickets pequenos, ordenados por dependências, com definição de pronto.
5. `impeccable` + `ui-ux-pro-max` (se instaladas e compatíveis): pesquisa de padrões de UX, hierarquia visual, design tokens, estados e acessibilidade; conciliar resultados num design system próprio, sem copiar telas protegidas.
6. `implements`: implementar tickets por fatias verticais, com entregas executáveis. Se a skill não existir, executar manualmente o plano documentado.
7. `tdd`: para regras de negócio e contratos, escrever testes que falham antes de implementar.
8. `code-review`: revisão crítica de segurança, corretude financeira, concorrência, UX, performance, acessibilidade e arquitetura. Corrigir achados antes de avançar.
9. `handoff`: ao final de cada fase, produzir resumo do que foi feito, decisões, comandos, testes, pendências, riscos e próximo ticket; preservar contexto entre sessões.

Não executar automaticamente comandos de instalação de skills de fontes desconhecidas. Solicitar aprovação para instalações, serviços externos, custos e alterações destrutivas.

## 1. Produto e objetivos

**Nome provisório:** BBDC Monitor. **Público:** um único investidor iniciante. **Plataformas:** PWA responsivo para desktop (até 1920×1080 e maiores), tablets e celulares pequenos (~320 px de largura); iOS Safari instalado na Tela de Início, Android Chrome e navegadores desktop modernos. **Idioma:** pt-BR, moeda BRL, datas `dd/MM/yyyy`, timezone `America/Sao_Paulo`.

Objetivos: (a) visualizar carteira e P&L bruto; (b) acompanhar preço e notícias de BBDC3 e BBDC3F com proveniência e atraso; (c) aplicar regras transparentes do plano de 3–6 meses; (d) emitir alertas de revisão e notificações push/sonoras quando suportadas; (e) registrar decisões manuais e histórico; (f) nunca negociar automaticamente na XP nem solicitar credenciais XP.

**Não objetivos do MVP:** corretora integrada, ordens automáticas, day trade, previsões garantidas, aconselhamento financeiro personalizado por IA sem supervisão, multiusuário comercial, alta frequência, streaming tick-by-tick sem licença apropriada.

### Carteira inicial — fonte de verdade

- Ativo: **BBDC3**, comprado no fracionário **BBDC3F**; economicamente são as mesmas ações ordinárias.
- Quantidade: **40 ações**.
- Custo total efetivamente desembolsado: **R$ 508,40**.
- Custo unitário efetivo: **R$ 12,71**.
- A XP exibiu preço médio de R$ 12,65 em determinado momento; **NÃO** usar esse valor para recalcular o custo confirmado pelo investidor.
- Orçamento de referência: **R$ 1.000,00**.
- Saldo não aplicado de referência: **R$ 491,60**. Não presumir que permaneça disponível para sempre: oferecer edição e reconciliação manual.
- P&L bruto = `quantity * latest_eligible_price - actual_total_cost`; rentabilidade = `gross_pnl / actual_total_cost * 100`.
- Exibir também preço de referência, data/hora, mercado/ticker, fonte, idade do dado, mercado aberto/fechado, status de atraso e ausência de dados. Não inventar cotação.
- Cotação do fracionário pode ter liquidez/último negócio diferente da do lote padrão; para marcação da posição usar BBDC3 com transparência e apresentar BBDC3F separadamente quando houver dado confiável.
- Valores em BRL com arredondamento apropriado e cálculo decimal seguro (`decimal.js` ou inteiro em centavos; documentar convenção), nunca `float` como fonte contábil.
- Custos, impostos e proventos ficam separados do P&L bruto; não apresentar líquido sem informações suficientes.

### Plano inicial editável (não são ordens automáticas)

- Horizonte de análise: **3–6 meses**, revisões semanais e por evento.
- Regra padrão: **MANTER/OBSERVAR**, sem incentivar giro diário.
- Entrada histórica R$ 12,60–12,90: faixa contextual, não obrigação de recomprar.
- Recuperação confirmada em torno de **R$ 13,40**: **AVALIAR COMPRA** de até 20 ações adicionais, apenas se fundamentos, orçamento e concentração permitirem. Definir confirmação na especificação (ex.: fechamento sustentado e comparação com volume); não assumir regra técnica sem teste/consentimento.
- R$ 14,00–14,50: **AVALIAR VENDA PARCIAL**.
- R$ 15,00–16,00: **REAVALIAR REALIZAÇÃO**.
- R$ 17,00–18,00: **REAVALIAR REALIZAÇÃO**.
- R$ 18,00–20,00: cenário otimista **hipotético**, nunca promessa nem preço-alvo garantido.
- Abaixo de R$ 12,40: **ALERTA DE RISCO E REVISÃO**; R$ 12,00 e R$ 11,50: escalada de risco. Não gerar stop automático nem dizer que a venda garante proteção.
- Notícias materiais negativas (inadimplência, provisões, resultados, governança, regulação, guidance): **REVISÃO EXTRAORDINÁRIA** com fonte, data e evidência. Não duplicar notícias antigas.
- Recomendações são rótulos de triagem: `MANTER`, `AVALIAR_COMPRA`, `AVALIAR_VENDA`, `REVISAR_RISCO`, `DADOS_INSUFICIENTES`; cada uma com regra acionada, explicação, confiança/limitações e ação manual sugerida. Nenhuma é ordem de negociação.
- Preservar reserva não aplicada e alertar sobre concentração em um único ativo.

## 2. Decisões técnicas — defaults a validar por benchmark

### Monorepo

- `pnpm` workspaces + **Turborepo**; **`pnpm dev`** na raiz inicia frontend e backend, com hot reload.
- Node.js LTS suportado e versões fixadas em `packageManager`/`.nvmrc`; TypeScript estrito.
- `apps/web`: **React + Vite** como baseline, com experimento opcional `preact/compat` somente se passar testes de shadcn/Radix/Recharts, acessibilidade, runtime e bundle. Não instalar React e Preact simultaneamente sem propósito; registrar ADR de decisão. `vite-plugin-pwa`/Workbox.
- `apps/api`: **Fastify**, TypeScript, Zod e OpenAPI, logging estruturado, tratamento centralizado de erros.
- `apps/worker`: tarefas agendadas de coleta/avaliação/push; pode compartilhar runtime com API no dev, mas isolado em produção.
- `packages/ui`: componentes, tokens e Storybook opcional.
- `packages/contracts`: schemas Zod, DTOs, tipos e erros públicos, sem importar infraestrutura.
- `packages/domain`: regras puras, matemática financeira, avaliação de gatilhos, deduplicação.
- `packages/config`: presets compartilhados de TypeScript, ESLint e Tailwind.
- `packages/testing`: fixtures e utilitários de teste.
- `infra/`: Docker Compose, scripts de banco, deploy, observabilidade.
- `docs/`: spec, ADRs, diagramas, runbooks, segurança, handoffs.

### Backend e persistência

- PostgreSQL + **TypeORM** (obrigatório; não utilizar Prisma). Usar DataSource, entidades e repositórios TypeORM somente na infraestrutura, migrations explícitas versionadas e `synchronize: false` fora de testes descartáveis. Banco em Docker no desenvolvimento. SQLite somente se uma ADR demonstrar ganho relevante; manter PostgreSQL como alvo.
- Clean Architecture **pragmática**: `domain` sem dependências de framework; `application` com casos de uso e interfaces; `infrastructure` com adapters TypeORM/market data/push; `presentation` com rotas HTTP. Inversão de dependências e SOLID onde reduz acoplamento, sem criar camadas artificiais.
- Módulos: `portfolio`, `market-data`, `alerts`, `news`, `notifications`, `settings`, `audit`, `health`.
- Tabelas sugeridas: `holdings`, `transactions`, `cash_ledger`, `quote_snapshots`, `provider_status`, `alert_rules`, `alert_events`, `notification_deliveries`, `push_subscriptions`, `news_items`, `news_event_links`, `user_preferences`, `job_runs`, `audit_logs`. Criar somente as necessárias ao MVP; migrations versionadas.
- Single-user: autenticação real para acesso pela internet, com sessão segura, rate limiting e proteção CSRF quando pertinente; nunca expor dashboard privado publicamente. Em ambiente local, documentar modo de desenvolvimento isolado. Não armazenar credenciais da XP.
- Segredos em env do servidor, nunca em Vite `VITE_*` nem no Git. `.env.example` sem valores reais. Chaves VAPID públicas/privadas separadas.
- `GET /api/v1/portfolio`, `GET /api/v1/quotes?symbols=BBDC3,BBDC3F`, `GET /api/v1/alerts`, `GET /api/v1/news`, `GET /api/v1/health`, `GET /api/v1/events` (SSE), `GET/PATCH /api/v1/settings`, `POST /api/v1/transactions`, `POST/DELETE /api/v1/push-subscriptions`, `POST /api/v1/notifications/test` (dev/admin). Implementar OpenAPI e exemplos de request/response, paginação, autenticação, validação e códigos HTTP. PATCH parcial idempotente quando adequado, DELETE com semântica clara. Não expor endpoints de ordens de corretora.
- Jobs idempotentes com lock distribuído ou transacional; retry com backoff e jitter; índices únicos para deduplicação. Inicialmente scheduler simples e confiável; adicionar BullMQ/Redis somente se justificar por volume/reliability.

### Dados de mercado

- Criar interface `MarketDataProvider` com adapters substituíveis. Avaliar **brapi.dev**, fontes oficiais/licenciadas da B3 e alternativas com suporte explícito a BBDC3/BBDC3F. **Não assumir** que qualquer API gratuita fornece tempo real, direito de redistribuição, cobertura fracionária, histórico ou SLA.
- Fazer prova de conceito e documentar: planos gratuitos, autenticação, rate limit, atraso, cobertura, timestamp de mercado versus timestamp de coleta, fuso, disponibilidade em feriados, termos de uso, custos e fallbacks.
- Em indisponibilidade, usar último dado **rotulado como antigo**, não mascarar como live. Não inventar dados, não usar scraping proibido e não misturar preço de BBDC3 com último negócio de BBDC3F sem identificação.
- Estratégia padrão: **fetch + TanStack Query** com cache, `staleTime`, refetch condicional quando a aba está visível; **SSE** unidirecional para eventos gerados pelo servidor se fizer sentido; **WebSocket** apenas após evidência de necessidade bidirecional/baixa latência. Push em background não depende de WebSocket.
- Respeitar horário e calendário da B3, feriados e atrasos; agenda de fechamento configurável, sem prometer atualização instantânea. Evitar polling agressivo para preservar cota gratuita.

### Push, som e PWA

- Preferência inicial: **Web Push padrão com VAPID** (`web-push` no Node), Push API + Service Worker, sem SaaS pago. Verificar suporte atual por navegador e plataforma antes de definir compatibilidade final.
- Em iOS, instruir instalação do PWA na Tela de Início e permissão concedida por gesto do usuário; em todos os sistemas, respeitar consentimento, modo silencioso, foco/Não Perturbe e limites do sistema.
- Notificação deve funcionar com app fechado **quando o navegador/sistema permitir**, mas entrega e horário **não são garantidos**. Som customizado em background não é garantido; oferecer som opcional **apenas com app aberto e após interação/consentimento**, respeitando autoplay e acessibilidade. Nunca prometer push sonoro customizado em iOS com app fechado.
- Testar subscriptions expiradas, unsubscribe, falha 404/410, múltiplos dispositivos, deduplicação, TTL, quiet hours, rate limits e teste de push. Notificação sem informações financeiras sensíveis na tela bloqueada por padrão; conteúdo detalhado ao abrir app autenticado.
- Manifest, ícones originais, `display: standalone`, atualização segura de Service Worker, offline shell e último snapshot claramente datado. HTTPS obrigatório em produção.

## 3. UX e identidade visual

Criar design system original chamado provisoriamente **Atlas Finance**: sóbrio, confiável, contemporâneo, amigável, com alto contraste, tipografia legível e densidade progressiva. Cores de alta/baixa não devem ser único indicador: usar texto, ícones e contexto. Suporte a tema claro/escuro, preferências de redução de movimento, foco visível, teclado, leitor de tela, touch targets >=44px quando possível e WCAG 2.2 AA como meta.

Telas MVP:
1. **Visão geral**: patrimônio estimado, custo, P&L bruto R$/%, saldo, status do mercado e timestamp; recomendação em linguagem natural com explicação e botão `Entender motivo`.
2. **Ativo BBDC3**: gráfico de 1D/1S/1M/3M/6M, linhas de referência, legenda, fonte e atraso, comparação BBDC3F sem confusão de liquidez.
3. **Plano e alertas**: faixas editáveis, prioridades, confirmação de alterações, histórico de gatilhos, silenciar/reativar.
4. **Notícias**: fonte, data, link, classificação cautelosa e motivo de relevância.
5. **Histórico da carteira**: lançamentos manuais, P&L e auditoria; sem sincronização não oficial com XP.
6. **Configurações**: instalação PWA, permissões push, som em primeiro plano, horário silencioso, tema, dados e privacidade.

Responsividade: 320/360/375/390/430/768/1024/1280/1440/1920 px, viewport 1920×1080; navegação inferior no celular e sidebar no desktop; gráficos sem overflow; skeletons, vazio, offline, erro, atualização, cotação atrasada e mercado fechado. Evitar excesso de badges, cores berrantes e notificações ansiosas. Usar **shadcn/ui + Radix** (com Tailwind CSS) como base de acessibilidade; **Lucide** para ícones; **Recharts** para gráficos, com lazy-loading. Comparar bundle de React com Preact/compat; não sacrificar estabilidade de bibliotecas por poucos KB.

Entregar tokens (`color`, `space`, `radius`, `type`, `shadow`, `motion`, `breakpoints`), componentes e guidelines, screenshots e relatório de acessibilidade. Documentar comportamento para usuários com daltonismo e leitor de tela.

## 4. Segurança, confiabilidade e responsabilidade financeira

- Aplicação é **apoio à decisão**, não recomendação profissional nem execução. Exibir disclaimer discreto e compreensível.
- **Não integrar login/senha da XP, automação de ordens, scraping de conta ou APIs privadas** sem autorização explícita, documentação oficial e avaliação de segurança.
- Validar entrada com Zod; parametrizar queries via ORM; CORS estrito; headers de segurança; CSP adequada; autenticação e autorização; rate limiting; evitar XSS/CSRF/SSRF; logs sem segredos; dependências auditadas.
- Dados financeiros e pessoais privados: minimização, retenção documentada, backups, restauração testada, exportação e exclusão. TLS em produção. LGPD quando aplicável.
- Alertas não podem usar preço sem timestamp nem disparar repetidamente pelo mesmo evento. Registrar `ruleId`, quoteId, versão do plano, decisão, causa, data e estado da entrega.
- Cenários de risco: API indisponível, preço negativo/nulo, ação desdobrada, dividendos/JCP, negociação suspensa, mercado fechado, dados fora de ordem, timestamps futuros, gaps de abertura, falha de push, worker duplicado, reconexão e mudanças manuais da carteira.

## 5. Estratégia de testes e captura E2E

**TDD obrigatório** em cálculo financeiro, avaliação de alertas, deduplicação, validade de preço, reconciliação da carteira, autorização e contratos.

- Unitários: Vitest, testes de borda com precisão decimal; casos R$ 12,71, R$ 12,40, R$ 13,40, R$ 14,00, R$ 14,50, R$ 18,00, R$ 20,00; múltiplas posições futuras; P&L zero; dados atrasados; horário de verão/fuso; feriados.
- Integração: Fastify `inject`, TypeORM com PostgreSQL de teste isolado, migrations e rollback; mocks de providers, push e jobs.
- Contratos: OpenAPI + Zod, **Pact** se houver real valor na separação de consumidor/provedor; evitar duplicação de testes sem ganho.
- E2E: Playwright desktop e emulações mobile; testes de navegação, login, dashboard, loading/offline, criação/edição de alertas, transações, permissões e acessibilidade com axe-core.
- **Captura de fluxos**: traces, screenshots, vídeo, HAR e logs de requests/responses em ambiente de teste; registrar GET/POST/PATCH/DELETE e seus payloads **sanitizados** (nunca tokens, cookies, dados pessoais ou chaves). Playwright codegen é opcional para explorar fluxos, mas testes finais devem ser determinísticos e revisados.
- Push real deve ser testado manualmente em iPhone instalado e Android; Playwright não comprova entrega real do sistema operacional. Criar checklist de homologação manual.
- Performance: Lighthouse CI, budgets de JS e LCP/INP/CLS, análise de bundle, lazy-load de charts, Web Vitals, rede lenta e CPU reduzida.
- A11y: axe, teclado, leitor de tela manual e contraste. Testar estados negativos e ausência de rede.
- Exigir evidência por ticket: testes executados, logs relevantes, screenshots, tradeoffs e review.

## 6. Roadmap e gates

**Fase 0 — Descoberta (sem código de produção):** auditar ambiente, skills, APIs de mercado, licenças, push e opções de deploy. Executar grillme apenas para decisões bloqueantes. Entregar `docs/brief.md`, `docs/risks.md`, ADRs iniciais.

**Fase 1 — Spec/UX:** to-spec, to-tickets, design system, wireframes responsivos, protótipo estático e contratos. Gate: critérios de aceite e UX aprovados.

**Fase 2 — Monorepo funcional:** `pnpm install`, `pnpm dev`, apps web/api, banco em Docker, healthcheck, lint/typecheck/test, CI; README para Windows/macOS/Linux. Gate: onboarding reproduzível.

**Fase 3 — MVP carteira:** posição inicial, cálculo de P&L, quote provider adapter com fallback e timestamps, dashboard responsivo, histórico manual. Gate: testes financeiros e E2E verdes.

**Fase 4 — Alertas e notícias:** engine de regras, revisão de risco, deduplicação, jobs, notícias com proveniência, Web Push, painel de permissões e testes de dispositivo. Gate: nenhuma notificação enganosa/duplicada.

**Fase 5 — Hardening:** auth, segurança, observabilidade, backups, auditoria, testes de carga, acessibilidade, otimização Preact/React baseada em medição, docs de deploy. Gate: checklist de produção aprovado.

**Fase 6 — Hospedagem opcional:** comparar VPS Hostinger + Docker Compose + reverse proxy (Caddy/Traefik) com plataformas gerenciadas, incluindo custo real, HTTPS, PostgreSQL, backups, worker persistente, domínio, uptime e recuperação. Não contratar ou publicar sem aprovação. GitHub **privado**, nome de repositório escolhido pelo usuário, secrets protegidos, branch protection, PRs e CI. Nunca fazer push sem autorização explícita.

## 7. Critérios de aceite finais

1. `pnpm dev` inicia todos os serviços de desenvolvimento requeridos; README informa pré-requisitos, banco, migrações, seed e testes.
2. A carteira inicial exibe 40 BBDC3, custo R$ 508,40 e saldo R$ 491,60 sem usar o preço médio divergente da XP.
3. Para preço R$ 13,10, posição = R$ 524,00; P&L bruto = **R$ 15,60 (+3,07% arredondado)**. Para R$ 13,03, posição = R$ 521,20; P&L = **R$ 12,80 (+2,52%)**.
4. Cotações mostram símbolo, provedor, horário de mercado, horário de coleta e atraso. Sem dado válido: `DADOS_INSUFICIENTES`, nunca preço fictício.
5. Alertas identificam eventos novos, respeitam o plano e são idempotentes; a decisão padrão é manter quando não houver motivo para agir.
6. PWA instalável, offline shell, push opt-in, unsubscribe, sem promessa de som customizado em background.
7. UX utilizável em 320 px e 1920 px, navegação por teclado, sem overflow horizontal, gráficos acessíveis e tema claro/escuro.
8. CI passa lint, typecheck, unit, integration, E2E smoke, audit de segurança e build.
9. Nenhum dado de login XP é solicitado; nenhuma ordem é executada.
10. Documentação final inclui arquitetura, ADRs, contratos OpenAPI, threat model, runbook, custos, limitações da fonte de dados, guia de uso e handoff.

## 8. Perguntas realmente pendentes para `grillme`

As decisões acima são defaults aceitos para o planejamento. Perguntar apenas se necessário:

1. O repositório privado deve ser criado em qual conta/organização GitHub e com qual nome? **Não criar sem permissão**.
2. O app será acessível apenas por você com login, ou também por familiares? Default: apenas você.
3. Há domínio e VPS Hostinger existentes? Default: desenvolvimento local, sem hospedagem inicial.
4. Você aceita usar API gratuita com cotações atrasadas, rotuladas, até haver fonte licenciada? Default: sim, sem alegar tempo real.
5. Quais dispositivos reais serão usados para homologar push? Default: iPhone + Chrome desktop, adicionar Android quando disponível.
6. Quais horários de silêncio deseja? Default: sem som em background, push apenas de eventos materiais; configurável.
7. Confirmar se deseja manter a revisão do ChatGPT independente do PWA. Default: sim, sem duplicar notificações desnecessárias.

## 9. Primeira execução exigida

Comece **agora** com uma resposta curta que: (a) liste as skills realmente encontradas, (b) aponte lacunas bloqueantes, (c) apresente 2–3 ADRs essenciais (React vs Preact, Web Push, provedor de cotação), (d) mostre a árvore de pastas proposta, (e) gere `docs/brief.md` e `docs/spec.md` via workflow disponível, (f) crie backlog priorizado via `to-tickets`, e (g) **pare antes de criar GitHub, contratar serviços ou realizar deploy**. Só então avance para código de MVP mediante aprovação do usuário. Não afirme ter executado comandos/testes que não executou.

---

## 10. Governança obrigatória do Claude Code: `CLAUDE.md`, specs, agents e subagents

**Esta seção é mandatória e faz parte da definição de pronto da Fase 0.** Não basta mencionar agentes: criar arquivos reais, pequenos e utilizáveis, versionados no repositório. Primeiro consultar a documentação do Claude Code efetivamente instalado para confirmar caminhos, frontmatter, sintaxe e ferramentas permitidas. Ajustar os exemplos abaixo à versão real; não presumir que nomes de skills são comandos disponíveis.

### 10.1 Arquivos de instruções e memória do projeto

Criar `CLAUDE.md` na raiz (nome exato, maiúsculo), conciso e operacional, contendo:

- Missão do produto, escopo single-user, idioma pt-BR na UI e inglês para identificadores.
- Decisões imutáveis: **TypeORM + PostgreSQL**, Fastify, pnpm/Turborepo, React baseline, Preact opcional após compatibilidade comprovada, sem Prisma.
- Fonte de verdade financeira: 40 BBDC3 via BBDC3F, R$508,40 de custo real, R$491,60 não aplicado; valores atualizáveis por transações, sem editar silenciosamente o histórico.
- Mapa do monorepo, comandos exatos de desenvolvimento, lint, typecheck, migrations, testes e build, validados na máquina real.
- Regras de segurança, segredos, aprovação humana para GitHub/deploy/custos/alterações destrutivas, proibição de ordens automáticas na XP.
- Convenções de commits, nomenclatura, qualidade, TDD, revisão, documentação e handoff.
- Como encontrar `specs/`, ADRs, tickets, agentes e skills; política de não inventar resultados de testes.
- Contexto mínimo de sessão: antes de agir, ler `CLAUDE.md`, `specs/README.md`, o ticket ativo e último handoff; após agir, atualizar artefatos pertinentes.

Criar instruções adicionais por área **somente quando realmente úteis**, evitando duplicar o conteúdo da raiz. Não guardar segredos, cookies, tokens ou dumps de produção nesses arquivos.

### 10.2 Estrutura obrigatória de especificações

Criar e manter:

```text
CLAUDE.md
.claude/
  agents/
    product-analyst.md
    solution-architect.md
    frontend-ui-engineer.md
    backend-domain-engineer.md
    market-data-engineer.md
    qa-e2e-engineer.md
    security-reviewer.md
    devops-engineer.md
  skills/                     # apenas skills locais realmente criadas/instaladas e auditadas
specs/
  README.md                   # índice, status e rastreabilidade
  000-product-brief.md
  010-functional-requirements.md
  020-non-functional-requirements.md
  030-domain-and-financial-rules.md
  040-data-sources-and-freshness.md
  050-api-contracts.md
  060-pwa-push-and-audio.md
  070-design-system-and-accessibility.md
  080-security-privacy-and-threat-model.md
  090-test-strategy-and-e2e-evidence.md
  100-deployment-and-operations.md
  adr/
    0001-react-preact.md
    0002-typeorm-postgresql.md
    0003-fetch-sse-websocket.md
    0004-web-push-vapid.md
    0005-market-data-provider.md
  tickets/
    README.md
    EPIC-01-foundation.md
    EPIC-02-portfolio.md
    EPIC-03-market-data.md
    EPIC-04-alerts-push.md
    EPIC-05-design-system.md
    EPIC-06-security-quality.md
  handoffs/
    README.md
    YYYY-MM-DD-phase-name.md
  evidence/
    README.md
    e2e/                     # evidência sanitizada, sem credenciais
```

Cada spec deve conter: objetivo, contexto, decisões, requisitos funcionais e não funcionais aplicáveis, casos normais e de erro, critérios de aceite testáveis, dependências, riscos, questões em aberto e links para ADR/tickets/testes. Cada ticket deve indicar: identificador, prioridade, estimativa relativa, dependências, arquivos afetados, critérios de aceite, testes obrigatórios e Definition of Done. Manter uma matriz requisito → ticket → teste → evidência.

### 10.3 Subagentes especializados

Usar o mecanismo de **subagents nativo do Claude Code**, após verificar a documentação instalada. Criar os oito arquivos `.claude/agents/*.md` acima com frontmatter válido, descrição de quando delegar, ferramentas mínimas necessárias e instruções delimitadas. Os nomes abaixo representam papéis, não garantem disponibilidade automática de ferramentas.

- `product-analyst`: valida requisitos contra este prompt, executa grillme somente para lacunas e mantém specs e critérios de aceite.
- `solution-architect`: avalia ADRs, Clean Architecture pragmática, fronteiras de módulos, dependências e qualidade de integração.
- `frontend-ui-engineer`: implementa UI mobile-first, shadcn/Radix, Tailwind, tokens, acessibilidade e responsividade.
- `backend-domain-engineer`: implementa Fastify, casos de uso, Zod, TypeORM DataSource/repositories/migrations, transações e idempotência.
- `market-data-engineer`: avalia cobertura, latência, licenças e limites de APIs; não inventa feed em tempo real.
- `qa-e2e-engineer`: TDD, Vitest, Playwright, Pact quando justificado, cenários negativos e evidências sanitizadas.
- `security-reviewer`: revisa autenticação, Web Push, CSP, segredos, proteção de endpoints e risco de exposição de carteira; por padrão, não executa mudanças destrutivas.
- `devops-engineer`: Docker, CI, observabilidade, backups, GitHub privado e estudo Hostinger; não publica nem cria recursos pagos sem aprovação.

**Orquestração:** o agente principal continua responsável por decisões e integração. Delegar tarefas com escopo explícito, artefatos esperados e critérios de aceite. Não permitir que dois agentes editem o mesmo arquivo simultaneamente; dividir ownership por módulo ou usar integração sequencial. Exigir review cruzado entre implementador e revisor. Resumir achados de cada subagente no handoff. Nunca usar subagentes como substitutos de testes reais.

### 10.4 Sequência operacional das skills

1. Descobrir catálogo real com `findskills`/mecanismo disponível; registrar versão, origem, permissões e compatibilidade. Não instalar de fonte não confiável sem consentimento.
2. `grillme`: carregar decisões preenchidas, perguntar apenas o indispensável, registrar respostas e defaults nas specs.
3. `to-spec`: produzir specs e ADRs completos; identificar explicitamente riscos financeiros e de disponibilidade de dados.
4. `ui-ux-pro-max` + `impeccable`: construir e revisar identidade visual, design tokens, componentes, estados, acessibilidade e mobile-first. Resolver conflitos pelo design system documentado.
5. `to-tickets`: decompor em fatias verticais testáveis e ordenar por dependência.
6. `tdd`: RED → GREEN → REFACTOR para regras financeiras, alertas, contratos e segurança; testes de UI e E2E proporcionais.
7. `implements`: executar ticket por ticket, com revisão e evidência, sem criar infraestrutura excessiva.
8. `code-review`: executar análise independente, classificar severidade, corrigir bloqueadores e repetir testes.
9. `handoff`: registrar progresso, decisões, comandos reais, testes executados, resultados, arquivos alterados, pendências e instruções para a próxima sessão.

Se alguma skill não estiver disponível, não declarar execução fictícia. Documentar a alternativa equivalente e manter o mesmo resultado verificável.

### 10.5 Convenções específicas de API, observabilidade e testes

- Definir DTOs Zod e OpenAPI para GET, POST, PUT (se usado), PATCH e DELETE, status codes, erros padronizados, autenticação e exemplos de payload; não criar PUT artificialmente apenas para completar lista.
- Em E2E Playwright, capturar requisições e respostas relevantes, status, duração, `content-type`, `correlation-id`, traces, vídeo e screenshots **somente em ambientes de teste e com dados sintéticos**. Remover `Authorization`, cookies, tokens, dados pessoais e credenciais antes de persistir evidências. Não contornar permissões de navegador/sistema.
- Criar fixtures com cotação normal, atraso, mercado fechado, timeout, HTTP 429, indisponibilidade, quote fora de ordem, duplicidade de evento, erro de migração e falha de entrega push.
- Para integrações externas, usar mocks determinísticos em CI; smoke test opcional e controlado contra API real, respeitando limites e termos.
- Adotar `decimal.js` ou equivalente para dinheiro e quantidades, evitar ponto flutuante para cálculos contábeis; armazenar valores monetários como NUMERIC no PostgreSQL e expor serialização consistente nos contratos.
- O `pnpm dev` deve iniciar web, API e worker; o PostgreSQL pode ser iniciado por Docker Compose documentado ou por script de bootstrap, com healthcheck e falha amigável quando indisponível. O comando não deve esconder falha de conexão com banco.
- Web Push VAPID: biblioteca Node `web-push` como candidata inicial; provar em Android e iOS instalado, sem garantir som customizado quando fechado. Para app aberto, oferecer som opt-in e fallback visual acessível.
- Descrever o fluxo real de alertas: provedor → normalização → persistência de snapshot → avaliação de regras → deduplicação transacional → fila/outbox → push → registro de entrega. Não enviar notificações diretamente durante transações de banco.

### 10.6 Entregáveis obrigatórios antes de implementar funcionalidades

O Claude deve apresentar e criar, no repositório local, pelo menos:

1. `CLAUDE.md` válido e útil, sem texto genérico excessivo.
2. `specs/` preenchido com brief, requisitos, domínio financeiro, dados, API, PWA, UX, segurança e testes.
3. ADRs comparando React/Preact, SSE/WebSocket/fetch, Web Push e provedores de cotação.
4. Agentes `.claude/agents/` com fronteiras de responsabilidade e configuração válida.
5. Backlog em `specs/tickets/` com rastreabilidade.
6. Primeiro handoff, incluindo lacunas e próximas ações.
7. Árvore final do monorepo e plano de implementação faseado, com aprovação antes de operações externas.

**Comando inicial sugerido para o Claude Code:**

> Leia integralmente `CLAUDE_MASTER_BBDC_MONITOR_TYPEORM_COMPLETO.md`. Verifique as skills disponíveis e a documentação de agents/subagents do Claude Code instalado. Execute a descoberta, grillme somente para bloqueios, to-spec, ADRs, to-tickets e o desenho do design system. Crie `CLAUDE.md`, `.claude/agents/`, `specs/`, tickets e o primeiro handoff com conteúdo real e verificável. TypeORM é obrigatório e Prisma é proibido. Pare para aprovação antes de criar repositório GitHub, contratar serviços, fazer deploy ou executar ordens financeiras. Não declare testes ou ferramentas como executados sem evidência.


---

## 11. Investigação prioritária: XP Bolsa (15 minutos) versus XP Carteira (aparentemente mais dinâmica)

### 11.1 Evidência fornecida pelo investidor em 09/11/2026

Há duas capturas de tela da XP no mesmo horário aparente de **11h25 (horário de Brasília)**:

- **Tela Bolsa:** exibe literalmente **“Cotações com atraso de 15 minutos”**, e BBDC3F e BBDC3 a **R$ 13,30**, com **+2,07%**. Este é o dado que a própria interface qualifica como atrasado.
- **Tela Carteira/Posição:** mostra **40 BBDC3**, custo unitário **R$ 12,71**, aplicado **R$ 508,40**, preço atual **R$ 13,28**, valor da posição **R$ 531,20**, lucro bruto acumulado **R$ 22,80 (+4,48%)** e resultado do dia **R$ 10,00 (+1,97%)**.
- Captura anterior da tela Carteira, aproximadamente **11h01**, mostrava BBDC3 a **R$ 13,32**, posição **R$ 532,80** e lucro **R$ 24,40 (+4,80%)**. Essa mudança de R$ 13,32 para R$ 13,28 não comprova latência zero; somente demonstra atualização do valor exibido.
- O horário do relógio do telefone **não é o timestamp de negociação da cotação**. Não presumir que o preço da Carteira seja instantâneo, mesmo que mude frequentemente.

**Hipóteses a investigar, sem afirmar nenhuma como fato:** endpoints/feeds distintos para Bolsa e Carteira; cache e TTL diferentes; cálculo interno de patrimônio a partir de cotação de outra origem; atualizações por polling, streaming, WebSocket, SSE ou outros mecanismos; última negociação diferente de preço de referência; sincronização da posição diferente de atualização de preço; diferença entre ativos BBDC3 e BBDC3F e seus horários de negociação.

### 11.2 Tarefa de pesquisa do Claude Code Opus (esforço alto)

Criar `specs/research/xp-quote-latency-investigation.md` e `specs/adr/ADR-market-data-provenance.md` com:

1. Pesquisa em **documentação pública oficial** da XP, da B3 e dos potenciais provedores, identificando termos de licença, políticas de dados de mercado, fontes de preço, limites de uso e eventuais modalidades gratuitas. Distinguir fato documentado, inferência e hipótese. Registrar URL, data de acesso e trecho curto de evidência.
2. Investigar se a XP oferece **API pública/oficial e autorizada** para cotação e/ou leitura de carteira do investidor pessoa física. Verificar requisitos, disponibilidade, autenticação e limitações. Se não houver evidência, marcar **não confirmado**; não inventar endpoint ou alegar integração.
3. Comparar latência de **origem do dado** (timestamp da negociação), **disponibilização do provedor**, **coleta no backend**, **transmissão** e **renderização no navegador**. Propor métricas `marketTimestamp`, `providerTimestamp`, `receivedAt`, `renderedAt`, `quoteDelaySeconds`, `quoteAgeSeconds`, `dataQuality`, `sourceName`, `sourceTermsUrl` e `isRealtimeVerified`.
4. Projetar experimento **manual e consentido**: usuário pode anotar/fornecer horários e preços vistos nas telas oficiais XP, sem qualquer coleta automatizada de sessão; comparar com APIs oficialmente permitidas usando relógios sincronizados, mesma espécie de preço e intervalo observacional. Descrever amostragem, incerteza, vieses, relógios e limites da comparação.
5. Avaliar provedores gratuitos, freemium e licenciados para BBDC3/BBDC3F: cobertura, granularidade, frequência, horário de negociação, histórico, rate limits, uso pessoal, termos, preço e risco de descontinuação. Criar matriz de decisão com opção gratuita recomendada para o MVP e upgrade futuro somente se justificado.
6. **Não usar engenharia reversa de API privada, captura de tráfego autenticado da XP, interceptação TLS, scraping de telas protegidas, reutilização de tokens/cookies, automação de login, bypass de paywall/licença ou extração de credenciais.** Playwright pode testar exclusivamente o PWA próprio, mocks e serviços cujo uso automatizado seja autorizado. Não acessar conta XP sem integração oficial expressamente autorizada.
7. Conclusão explícita: o PWA pode oferecer **atualização visual rápida de dados atrasados**, mas deve exibir a idade real da cotação. WebSocket não transforma dados atrasados em tempo real. Nunca prometer latência inferior à contratada.

### 11.3 Experimento técnico no próprio PWA

Criar um painel opcional **“Transparência da cotação”** exibindo: fonte, ticker, tipo de preço, horário do último negócio, horário da coleta, atualização da tela, atraso estimado e qualidade do dado. Se timestamps faltarem, usar `NÃO INFORMADO`, nunca `0s`.

Criar testes TDD para: feed de 15 minutos recebido agora; quote sem timestamp; relógio divergente; payload fora de ordem; BBDC3F sem negócios recentes; mudança visual sem atualização do timestamp de mercado; dia sem pregão; provider com erro 429; fallback stale; concorrência e idempotência. A recomendação `AVALIAR COMPRA/VENDA` deve ser bloqueada ou qualificada como **DADOS INSUFICIENTES** quando a defasagem inviabilizar decisão intradiária. Nunca converter alerta em ordem automática.

### 11.4 Protocolo e performance

Benchmark documentado entre **TanStack Query/fetch com polling moderado**, **SSE** e **WebSocket** com o MESMO conjunto de snapshots sintéticos: p50/p95 de entrega, consumo de banda, memória, CPU, reconexão, uso de bateria, comportamento em background, custo e complexidade. Para MVP pessoal de médio prazo, favorecer solução simples e econômica; não impor streaming de alta frequência sem necessidade comprovada.

Web Push via `web-push`/VAPID para eventos importantes (se permitido pelo navegador); áudio opcional quando PWA aberto e após consentimento. Notificação push em iOS/Android não garante som customizado nem entrega imediata. Prevenir duplicidade de alertas, limitar frequência, manter histórico e permitir silenciar.

### 11.5 Critérios de aceite da investigação

- Documento com evidências e limitações, sem afirmação de “XP em tempo real” sem fonte oficial.
- Matriz comparativa de pelo menos três abordagens de dados (quando disponíveis) e uma escolha justificada para o MVP.
- Contratos e exemplos JSON de cotação com timestamps de mercado, provedor e recepção.
- Prova de conceito isolada e testes para freshness, deduplicação e preço fracionário.
- Design de estados `AO_VIVO_VERIFICADO`, `ATRASADO`, `ULTIMO_FECHAMENTO`, `DESATUALIZADO`, `INDISPONIVEL`, sem classificação enganosa.
- ADR documentando por que usar fetch, SSE ou WebSocket; revisão por `code-review` e registro em `handoff`.

## 12. Regra de ouro: o PWA existe para cumprir o plano do investidor

O objetivo central não é copiar o home broker XP, fazer day trade ou criar uma plataforma comercial. É ajudar o investidor iniciante a acompanhar **40 ações BBDC3**, compradas via **BBDC3F**, por **R$ 508,40** (40 × R$ 12,71), dentro de orçamento **R$ 1.000**, saldo inicial **R$ 491,60**, horizonte de **3 a 6 meses**, sem necessidade de resgate imediato. A valorização a **R$ 18–20** é apenas cenário otimista, sem prazo ou probabilidade garantidos.

- Default **MANTER**; avaliar compra adicional de até 20 ações somente após confirmação de recuperação próxima de R$ 13,40, orçamento disponível e avaliação de concentração; avaliar realizações em R$ 14–14,50, R$ 15–16, R$ 17–18; revisar risco se perder R$ 12,40, com maior atenção em R$ 12 e R$ 11,50; revisar notícias e fundamentos (inadimplência, provisões, balanços). Todos são pontos de **revisão**, não ordens automáticas.
- Revisão diária após o fechamento dos pregões brasileiros e revisão semanal mais completa na sexta. Alertas extraordinários apenas por evento material, com supressão de repetição e explicação clara. Não estimular negociação diária.
- Dashboard deve sempre distinguir lucro bruto **não realizado** de dinheiro em caixa, custo real de preço atual, posição de saldo não aplicado e dados atuais de históricos. Exibir cenários de baixa, não somente valorização.
- A posição, orçamento, preços de entrada e regras devem ser **editáveis com confirmação e trilha de auditoria**, pois o usuário pode operar manualmente na XP. Nunca inferir operações a partir de variações de preço.
- Segurança: nenhuma execução de compra/venda, nenhuma coleta de credenciais XP, nenhuma afirmação de que a recomendação elimina risco. A decisão final é sempre humana.
- Produto pessoal privado; não incluir multi-tenant, billing, marketing, landing comercial ou hospedagem paga sem necessidade. Hostinger é opção futura, condicionada a custo e suporte técnico real.

## 13. Atualizações obrigatórias de documentação, agentes e backlog

Ao processar este briefing, Claude Code deve **manter todas as seções 0–10** e acrescentar a investigação e seus testes aos artefatos existentes:

- `CLAUDE.md`: prioridade do plano financeiro, proibição de dados “ao vivo” não comprovados, TypeORM único ORM, padrões de testes e autorização de ações externas.
- `specs/product/` ou caminho equivalente: fonte de verdade da carteira, fluxos de manutenção, alertas e cenários de risco.
- `specs/research/xp-quote-latency-investigation.md`: hipóteses, fontes, experimentos e conclusões.
- `specs/adr/`: decisões de provedores e transportes de dados, Web Push, React versus Preact e TypeORM.
- `specs/tickets/`: tickets específicos para pesquisa XP, prova de conceito, contrato de freshness, UI de proveniência, testes, monitoramento e revisão.
- `.claude/agents/`: atribuir pesquisa pública ao subagente de mercado, desenho de contratos ao arquiteto, testes ao QA, UX ao designer, segurança ao revisor. Subagentes não podem alegar ferramentas/skills executadas sem logs ou evidências.
- `specs/handoffs/`: registrar fontes verificadas, questões abertas, trade-offs, testes executados e próximos passos.
- Executar workflow `findskills` → `grillme` (apenas bloqueios) → `to-spec` → `ui-ux-pro-max`/`impeccable` → `to-tickets` → `tdd`/`implements` → `code-review` → `handoff`, usando os nomes reais das skills instaladas. Se indisponíveis, descrever alternativa e não simular execução.
- Criar fixtures sintéticas baseadas nos números **publicamente exibidos nas capturas fornecidas pelo usuário** (R$ 13,30 Bolsa, R$ 13,28 Carteira, 40 ações), sem salvar dados de conta, nomes, identificadores ou qualquer dado pessoal desnecessário.

### Instrução final para Claude Code Opus (alto esforço)

**Leia TODO este documento e trate as seções 0–13 como uma única especificação cumulativa.** Comece pela auditoria de skills, agentes e requisitos, realize a investigação documental sobre XP/B3/APIs autorizadas, e produza especificações, ADRs, tickets e primeiro handoff. Não substitua TypeORM por Prisma. Não inicie hospedagem, criação de GitHub remoto, gastos ou integração de conta XP sem aprovação. A pesquisa deve ser honesta sobre incertezas; o app deve continuar útil com cotações atrasadas, porque sua finalidade é seguir um plano de investimento de meses, não negociar em milissegundos.
