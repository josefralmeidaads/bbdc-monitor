# Spec — BBDC Monitor (síntese `to-spec`)

**Status:** ready-for-agent — seams de teste aprovados em 09/11/2026
**Gerado por:** skill `to-spec`, 09/11/2026. Detalhes normativos em `specs/` (000–100) e ADRs em `specs/adr/`. Vocabulário: `GLOSSARY.md`.

## Problem Statement

Sou um investidor iniciante com 40 ações BBDC3 compradas no fracionário (BBDC3F) por R$ 508,40, dentro de um orçamento de R$ 1.000, e tenho um plano de 3 a 6 meses com faixas de preço para revisar risco, compra adicional e realizações. Hoje acompanho isso pelo app da XP, que mostra telas com comportamentos diferentes: a tela Bolsa avisa “Cotações com atraso de 15 minutos”, enquanto a Carteira mostra preços que mudam, sem dizer de quando são. Não sei qual dado é atual, o percentual do dia da Carteira não bate com o que eu calcularia, e nada me lembra das regras do meu próprio plano. Isso me deixa ansioso, tentado a reagir a cada oscilação e sem um histórico das minhas decisões.

## Solution

Um PWA privado, instalável no iPhone e no desktop, que mostra a minha posição com custo real, P&L bruto e saldo não aplicado, sempre com a fonte e a idade de cada cotação. Ele avalia o meu plano versionado sobre preços de fechamento e me dá rótulos de triagem calmos e explicados (`MANTER` por padrão), nunca ordens. Avisa por push apenas em eventos materiais, sem duplicar, e guarda o histórico auditável de lançamentos, alterações de plano e alertas. O app não acessa a minha conta XP, não pede credenciais e não promete tempo real que não tem.

## User Stories

1. Como investidor, quero ver o valor estimado da minha posição em BBDC3, para saber quanto ela vale hoje.
2. Como investidor, quero ver meu custo total efetivo (R$ 508,40) e o custo médio (R$ 12,71), para não confundir com o preço médio de R$ 12,65 que a XP mostrou uma vez.
3. Como investidor, quero ver o P&L bruto em R$ e em %, para saber se estou ganhando ou perdendo sem fazer contas.
4. Como investidor, quero que o lucro não realizado fique visualmente separado do dinheiro em caixa, para não achar que já tenho esse lucro disponível.
5. Como investidor, quero ver meu saldo não aplicado (R$ 491,60) e o orçamento, para saber quanto ainda posso usar.
6. Como investidor, quero reconciliar manualmente o saldo não aplicado informando o motivo, para mantê-lo correto quando eu movimentar dinheiro fora do app.
7. Como investidor, quero ver de qual fonte veio cada cotação, para confiar (ou desconfiar) do número.
8. Como investidor, quero ver o horário do último negócio e a idade da cotação, para saber se o preço é de agora ou de meia hora atrás.
9. Como investidor, quero ver “NÃO INFORMADO” quando a fonte não diz o horário, para nunca ser enganado por um “0s”.
10. Como investidor, quero saber se o mercado está aberto, fechado ou sem pregão, para interpretar o preço corretamente.
11. Como investidor, quero um painel “Transparência da cotação” com fonte, ticker, tipo de preço, horários de negócio, coleta e tela, atraso e qualidade, para entender por que meu app e a XP mostram números diferentes.
12. Como investidor, quero que o app me diga `DADOS_INSUFICIENTES` quando não houver cotação válida, em vez de inventar um preço.
13. Como investidor, quero ver BBDC3F separado de BBDC3 e com aviso de liquidez, para não misturar os dois mercados.
14. Como investidor, quero ver o resultado do dia com a base de cálculo explicada, para entender por que a XP mostra 1,97% e o app 1,92%.
15. Como investidor, quero uma recomendação em linguagem natural com o rótulo do plano, para saber se há algo a revisar.
16. Como investidor, quero que o padrão seja `MANTER` quando nada no plano exige ação, para não ser estimulado a negociar todo dia.
17. Como investidor, quero tocar em “Entender motivo” e ver a regra acionada, a versão do plano, a cotação usada, a confiança e as limitações, para decidir com consciência.
18. Como investidor, quero ser lembrado de revisar o risco se o fechamento ficar abaixo de R$ 12,40, com escalada em R$ 12,00 e R$ 11,50, sem nenhum stop automático.
19. Como investidor, quero que a avaliação de compra adicional (até 20 ações) só apareça após recuperação confirmada perto de R$ 13,40, com orçamento e concentração verificados.
20. Como investidor, quero ser avisado para avaliar venda parcial entre R$ 14,00 e R$ 14,50 e reavaliar realização em R$ 15–16 e R$ 17–18.
21. Como investidor, quero ver R$ 18–20 apenas como cenário otimista hipotético, para não tratá-lo como meta garantida.
22. Como investidor, quero uma tabela de cenários de baixa e de alta, para enxergar riscos e não só a valorização.
23. Como investidor, quero que recomendações de compra ou venda sejam bloqueadas quando o dado estiver desatualizado, para não decidir com informação velha.
24. Como investidor, quero que alertas intradiários com dado atrasado apareçam só no app como preliminares, para não receber push ansioso.
25. Como investidor, quero receber cada alerta uma única vez por episódio, para não ser bombardeado.
26. Como investidor, quero editar as faixas do plano com confirmação, gerando uma nova versão, para adaptar o plano sem perder o histórico.
27. Como investidor, quero silenciar e reativar uma regra, para controlar o barulho.
28. Como investidor, quero ver o histórico de gatilhos com data, regra, versão e preço, para revisar minhas decisões.
29. Como investidor, quero registrar compras, vendas, proventos e desdobramentos manualmente, para refletir o que fiz na XP.
30. Como investidor, quero que correções sejam estornos auditados e não edições silenciosas, para confiar no histórico.
31. Como investidor, quero ver o P&L realizado separado do bruto após uma venda, para saber o que de fato realizei.
32. Como investidor, quero que o app nunca infira operações a partir de variações de preço, para que só o que eu lancei conte.
33. Como investidor, quero ser alertado sobre a concentração em um único ativo, para lembrar do risco.
34. Como investidor, quero ver notícias relevantes com fonte, data, link e o motivo da relevância, para me informar sem ruído.
35. Como investidor, quero marcar uma notícia como material negativa e gerar uma revisão extraordinária, para tratar eventos como inadimplência ou provisões.
36. Como investidor, quero que a mesma notícia não apareça duas vezes, para não perder tempo.
37. Como investidor, quero ativar avisos push com um toque e receber instruções de instalação no iPhone, para ser avisado com o app fechado quando o sistema permitir.
38. Como investidor, quero enviar um push de teste, para saber se está funcionando.
39. Como investidor, quero desativar os avisos a qualquer momento, para ter controle.
40. Como investidor, quero horário silencioso e limite diário de avisos, para proteger meu descanso.
41. Como investidor, quero que a notificação na tela bloqueada não mostre valores da carteira por padrão, para preservar minha privacidade.
42. Como investidor, quero um som opcional apenas com o app aberto, para perceber alertas sem promessas falsas em background.
43. Como investidor, quero usar o app offline vendo o último dado claramente datado, para consultar mesmo sem rede.
44. Como investidor, quero tema claro, escuro ou do sistema, para conforto visual.
45. Como investidor com eventual daltonismo, quero ganhos e perdas indicados por sinal, ícone e texto, além da cor.
46. Como usuário de leitor de tela, quero valores e gráficos descritos em texto, para entender tudo sem ver.
47. Como usuário de teclado, quero navegar e operar todas as telas sem mouse.
48. Como investidor, quero usar o app num celular pequeno (320 px) e num monitor 1920×1080 sem rolagem horizontal.
49. Como investidor, quero ver o gráfico do ativo em 1D/1S/1M/3M/6M com as faixas do plano e meu custo, para contextualizar o preço.
50. Como investidor, quero exportar todos os meus dados e apagá-los, para ter controle sobre eles.
51. Como investidor, quero entrar com login antes de qualquer acesso pela internet, para que ninguém veja minha carteira.
52. Como investidor, quero registrar manualmente preços vistos na XP junto com o snapshot do app, para comparar as fontes sem automação na minha conta.
53. Como investidor, quero inserir uma cotação manual rotulada como “Manual”, para seguir usando o app se a fonte gratuita falhar.
54. Como investidor, quero uma revisão diária após o fechamento e um resumo semanal às sextas, para manter o ritmo do plano de meses.
55. Como investidor, quero um aviso discreto de que o app é apoio à decisão e não recomendação profissional.

## Implementation Decisions

- **Arquitetura:** monorepo pnpm + Turborepo com app web (React + Vite, PWA), API (Fastify + Zod + OpenAPI), worker (coleta, avaliação, entrega de push) e pacotes de domínio (puro, sem ORM), contratos (schemas Zod), UI (Atlas Finance), configuração e testes. Clean Architecture pragmática: domínio → aplicação (casos de uso e portas) → infraestrutura (TypeORM, provedores, push) → apresentação (rotas).
- **Persistência:** PostgreSQL + TypeORM exclusivamente (ADR-0002). Prisma proibido. `synchronize: false`, migrations revisadas, `NUMERIC` para dinheiro, `timestamptz` UTC, índices únicos para idempotência, advisory locks para jobs.
- **Módulos:** portfolio, market-data, alerts, news, notifications, settings, audit, health.
- **Tabelas do MVP:** holdings (projeção), transactions, cash_ledger, quote_snapshots, provider_status, investment_plans (versionado), alert_rules, alert_events, notification_outbox, notification_deliveries, push_subscriptions, news_items, user_preferences, job_runs, audit_logs, users/sessions (single-user).
- **Domínio de dinheiro:** decimal.js; exibição HALF_UP com 2 casas; contratos serializam dinheiro como string decimal.
- **Provedores (ADR-0005):** interface `MarketDataProvider` com adapters **MT5 da corretora (padrão intradiário, ponte local só leitura — ADR-0010)**, B3 COTAHIST (fechamento oficial e fracionário), Manual e Fake. A brapi Gratuita foi removida em 10/11/2026. Sem qualquer integração com a XP.
- **Proveniência (ADR-0006):** toda `Quote` carrega `source`, `market`, `priceType`, `marketTimestamp` (nullable), `timestampSemantics`, `receivedAt`, `dataQuality`, `isRealtimeVerified`. Estados: `AO_VIVO_VERIFICADO` (inalcançável no MVP), `ATRASADO`, `ULTIMO_FECHAMENTO`, `DESATUALIZADO`, `INDISPONIVEL`.
- **Classificação de frescor:** função pura com entradas `marketTimestamp`, atraso declarado, status do mercado (calendário B3 versionado; grade atual 10h–17h55 + call até 18h) e `now`; tolerância = max(10 min, metade do atraso declarado).
- **Avaliação do plano:** base de **fechamento** para `AVALIAR_COMPRA`/`AVALIAR_VENDA`/risco confirmado; intradiário atrasado gera só eventos preliminares in-app. Confirmação de recuperação em R$ 13,40 = dois fechamentos oficiais consecutivos ≥ 13,40 com volume ≥ média de 20 pregões (aprovada). Reserva mínima de caixa após compra sugerida: R$ 200,00.
- **Dedup:** `dedupKey = ruleId:planVersion:level:basis:episodeStart`, único no banco; histerese de R$ 0,10 para rearmar.
- **Notificações:** outbox transacional → worker de entrega fora da transação → `web-push`/VAPID; 404/410 desativam a subscription; backoff com jitter; `topic` = dedupKey; conteúdo genérico na tela bloqueada; quiet hours e limite diário.
- **Transporte ao cliente (ADR-0003):** fetch + TanStack Query (60 s com aba visível e mercado aberto); SSE opcional na Fase 4; WebSocket rejeitado.
- **API:** endpoints de `specs/050` (portfolio, quotes, histórico, alerts, plan com `If-Match`, news, transactions com `Idempotency-Key` e estorno, settings, push-subscriptions, notifications/test, health, events). Erros em `problem+json`. Nenhum endpoint de ordem.
- **Resultado do dia:** base = valor da posição no fechamento anterior; a diferença para a XP é explicada na UI.
- **Design system Atlas Finance:** tokens claro/escuro, Lexend + Source Sans 3 com números tabulares, shadcn/ui + Radix + Lucide, Recharts lazy com tabela alternativa; movimento-assinatura “Régua do Plano”.
- **Segurança:** login single-user (Argon2id), sessão `HttpOnly/Secure/SameSite=Strict`, CSRF, rate limit, CSP estrita, segredos só no servidor, logs com redaction.

## Testing Decisions

- **Um bom teste** verifica comportamento observável num seam público, com valores esperados vindos de fonte independente (tabela de cenários DR-19, capturas da XP, exemplos do briefing), nunca recalculados como o código faz.
- **Seams aprovados:**
  1. Funções puras do domínio: cálculo de carteira, classificação de frescor, avaliação do plano, chave de dedup. É o seam principal: concentra a lógica financeira e de alertas.
  2. API HTTP via injeção do Fastify com PostgreSQL real em Docker e provedor fake: contratos, transações, idempotência, concorrência de workers, autorização.
  3. E2E Playwright do app completo com fixtures: fluxos, responsividade (320–1920 px) e acessibilidade (axe). Não comprova entrega real de push (checklist manual em dispositivo).
- **Módulos testados primeiro (TDD):** portfolio math, freshness, plan evaluation, dedup, sanitizador de evidências.
- **Prior art:** não há código no repositório ainda; as fixtures derivam de `specs/research/fixtures/xp-screens-2026-11-09.json`.

## Out of Scope

Integração com XP (login, API privada, scraping, captura de tráfego), ordens automáticas, day trade, streaming tick-by-tick, previsões ou aconselhamento automático, multiusuário/billing/landing comercial, provedores pagos e hospedagem paga sem aprovação, criação de repositório remoto e deploy nesta fase.

## Further Notes

- A investigação concluiu que não há fonte oficial que permita afirmar que a Carteira da XP é tempo real; os números da Carteira batem exatamente com o custo de R$ 12,71 (`specs/research/xp-quote-latency-investigation.md`).
- Hipótese H6 (a lista da Bolsa pode exibir a cotação de BBDC3 também para BBDC3F) será verificada com o COTAHIST oficial de 06/11/2026.
- Termos de uso da brapi estavam indisponíveis (404) em 09/11/2026; reavaliar antes de qualquer exposição pública.
