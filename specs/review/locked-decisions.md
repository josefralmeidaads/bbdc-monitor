# Registro de decisões protegidas

Decisões que **nenhum agente ou auditor reabre sem fato novo** ([protocolo §9](../../docs/agents/review-protocol.md#9-política-contra-ciclos-repetitivos)). Entrada obrigatória de todo revisor local e do ChatGPT.

**Regras deste registro**
- Só entra o que está comprovado em documento do repositório. Data ausente na fonte ⇒ “não registrada”, nunca estimada.
- **Status:** `Aceito` (decisão em vigor com aprovação registrada) · `Proposto` (escrito, sem aprovação registrada — **não** protegido, pode ser discutido) · `Substituído` (histórico; aponta para o ID que vale) · `Pendente de confirmação` (há indício, mas a fonte não basta; o investidor confirma).
- IDs são estáveis: nunca reutilizar nem renumerar. Decisão nova = ID novo; decisão trocada = a antiga vira `Substituído por LD-NNN`.
- Mudar um `Aceito` exige: fato novo identificável (commit, log, medição, documento) **e** decisão do investidor por seleção. Preferência de abordagem não é fato novo.
- “RETOMADA (commitada)” = `specs/handoffs/RETOMADA.md` no commit `13bb0e5`.

**Fontes citadas:** [CLAUDE.md](../../CLAUDE.md) · [GLOSSARY.md](../../GLOSSARY.md) · [spec 030](../030-domain-and-financial-rules.md) · [spec 090](../090-test-strategy-and-e2e-evidence.md) · [ADRs](../adr/README.md) · [RETOMADA](../handoffs/RETOMADA.md) · [Fase 0](../handoffs/2026-11-09-fase-0-descoberta.md) · [ticket 43](../tickets/issues/43-leilao-somado-e-etiqueta-como-a-xp.md) · [ticket 09](../tickets/issues/09-coleta-brapi-pelo-worker.md).

---

## A. Proibições e governança

### LD-001 — TypeORM + PostgreSQL; Prisma proibido
- **Status:** Aceito · **Data:** 09/11/2026 · **Escopo:** toda a persistência.
- **Fonte:** [ADR-0002](../adr/0002-typeorm-postgresql.md); CLAUDE.md §Decisões imutáveis.
- **Evidência:** ADR-0002 “Status: Aceito (decisão mandatória do investidor; não reabrir)”.
- **Reabrir só se:** o investidor revogar expressamente. Nenhum achado técnico reabre.

### LD-002 — Nenhuma integração com a XP; nada de ordens
- **Status:** Aceito · **Data:** não registrada (regra do CLAUDE.md desde o briefing) · **Escopo:** app, scripts, agentes.
- **Fonte:** CLAUDE.md §Decisões imutáveis e §Proibições.
- **Evidência:** CLAUDE.md: “Nenhuma integração com a XP”; “Nunca: credenciais XP no app…, ordens automáticas, scraping/engenharia reversa/captura de tráfego da XP, reutilização de tokens/cookies, bypass de licença”.
- **Reabrir só se:** o investidor revogar expressamente. Achado que proponha qualquer um desses itens é P0.

### LD-003 — Cinco rótulos de triagem, nunca ordens; default MANTER
- **Status:** Aceito · **Data:** 10/11/2026 (manter os 5 rótulos) · **Escopo:** Conselheiro, alertas, textos.
- **Fonte:** GLOSSARY “Rótulo de triagem”; spec 030 DR-09; CLAUDE.md §Prioridade do produto.
- **Evidência:** GLOSSARY: “Decisão de 10/11/2026: ficam os 5”; CLAUDE.md: “Default MANTER… nunca ordens”.
- **Reabrir só se:** o investidor pedir rótulo novo.

### LD-004 — Compra/venda avaliadas só por fechamento; fechamento do provedor = último candle do pregão no MT5
- **Status:** Aceito · **Data:** 10/11/2026 (fonte do fechamento) · **Escopo:** avaliação do plano (ticket 14), DR-10.
- **Fonte:** spec 030 DR-10; CLAUDE.md §Prioridade do produto.
- **Evidência:** DR-10: “Fonte do fechamento (decisão do investidor, 10/11/2026): o último candle do pregão no MT5… COTAHIST oficial (ticket 10) confere/corrige depois”.
- **Reabrir só se:** divergência medida entre o último candle do MT5 e o COTAHIST oficial (ticket 10) em pregão real.

### LD-005 — Dinheiro em `decimal.js` + `NUMERIC`; JSON com string decimal; nunca `float`
- **Status:** Aceito · **Data:** não registrada · **Escopo:** domínio, banco, contratos, web (só formata texto).
- **Fonte:** CLAUDE.md §Fonte de verdade financeira; RETOMADA (commitada) §4 “Dinheiro”.
- **Evidência:** CLAUDE.md: “Dinheiro em `decimal.js` + `NUMERIC`; JSON com string decimal; nunca `float`”. Exceção registrada: `toPlot` em `PriceChart.tsx` (só desenho no canvas).
- **Reabrir só se:** o investidor decidir. A exceção `toPlot` não é achado.

### LD-006 — Custo médio próprio, calculado pelos livros; nunca o médio da XP
- **Status:** Aceito · **Data:** 10/11/2026 (rótulos padrão XP) · **Escopo:** Posição, Início, gráfico, conciliação.
- **Fonte:** CLAUDE.md §Fonte de verdade financeira; GLOSSARY “Rótulos da tela no padrão XP”; ADR-0011 Decisão 4.
- **Evidência:** CLAUDE.md: “nunca o médio da XP”; ADR-0011: “Preço médio da XP… nunca viram linha de custo”.
- **Reabrir só se:** nunca por diferença com a XP. Diferença com a XP é conciliação (documento + análise), não defeito.

### LD-007 — Livros só de inserção; correção por estorno, nunca edição
- **Status:** Aceito · **Data:** 11/11/2026 (ticket 11 implementado) · **Escopo:** `transactions`, `transaction_reversals`, `cash_ledger`, `audit_logs`.
- **Fonte:** CLAUDE.md §Fonte de verdade financeira; [ticket 11](../tickets/issues/11-lancamentos-manuais-estorno-historico-e-auditoria.md); RETOMADA (commitada) §4 “Livros só de inserção”.
- **Evidência:** CLAUDE.md: “estorno, nunca edição; o banco recusa UPDATE/DELETE nos livros”.
- **Reabrir só se:** o investidor decidir. Débito conhecido (não é reabertura): gatilho `BEFORE TRUNCATE` (RETOMADA, débitos da sessão 19).

### LD-008 — Banco real: nunca escrita por script; exceções só com autorização por pregão
- **Status:** Aceito · **Data:** não registrada · **Escopo:** agentes, scripts, auditorias.
- **Fonte:** RETOMADA (commitada) §4 “Escrever no banco real”; CLAUDE.md §Comandos (`bars:backfill`).
- **Evidência:** “Nunca por script. Lançamentos só pela tela, pelo investidor… Única exceção: `bars:fold-auction --aplicar`, `bars:backfill --aplicar`, só com autorização explícita do investidor para aquele pregão, backup conferido antes e registro no `job_runs`”.
- **Reabrir só se:** o investidor decidir.

### LD-009 — Revisão do ChatGPT independente
- **Status:** Aceito · **Data:** 09/11/2026 · **Escopo:** este protocolo.
- **Fonte:** briefing mestre §8 (default); [Fase 0](../handoffs/2026-11-09-fase-0-descoberta.md) Q-G6.
- **Evidência:** Fase 0, “Respostas do investidor (09/11/2026, via seleção)”: “Q-G6 defaults §8 aceitos” (inclui “revisão do ChatGPT independente”).
- **Reabrir só se:** o investidor decidir.

## B. Dados de mercado

### LD-010 — MetaTrader 5 da corretora = fonte padrão; brapi removida
- **Status:** Aceito · **Data:** 10/11/2026 · **Escopo:** coleta, provedores, rótulos de fonte.
- **Fonte:** [ADR-0010](../adr/0010-mt5-realtime-via-broker.md) §“MT5 como fonte padrão, brapi removida”; [ADR-0005](../adr/0005-market-data-provider.md) “Atualização 10/11/2026”; ticket 09 `wontfix`.
- **Evidência:** ADR-0010: “o investidor decidiu: MT5 é a fonte padrão sempre; a brapi sai do app” (motivo: brapi carimbava horário recente em preço velho).
- **Reabrir só se:** o MT5 ficar indisponível de forma persistente **e** o investidor aprovar outro provedor (cadastro/token exigem aprovação).

### LD-011 — Ponte MT5 só leitura, só 127.0.0.1; credencial só no terminal; conta XP logada no MT5 autorizada
- **Status:** Aceito · **Data:** 09/11/2026 · **Escopo:** `apps/mt5-bridge`, `Mt5Provider`.
- **Fonte:** ADR-0010 §“conta XP no MT5 (09/11/2026, seleção, substitui a anterior)”; CLAUDE.md §Decisões imutáveis.
- **Evidência:** ADR-0010: “credenciais só dentro do terminal MT5 (nunca no app, `.env`, banco, logs ou chat)… a ponte só chama… funções de leitura de mercado”.
- **Reabrir só se:** o investidor decidir. Chamada da ponte a função de conta/ordem é P0.

### LD-012 — Leitura do MT5 a cada 2 s
- **Status:** Aceito · **Data:** 10/11/2026 · **Escopo:** worker (cotação e barras), tela do ativo.
- **Fonte:** ADR-0010 §“leitura a cada 2 s (10/11/2026, seleção)”.
- **Evidência:** ADR-0010: “Escolhido 2 s (recomendado; opções: 1 s, 2 s, manter 5 s)”. Configuração no código: `REALTIME_TICK_MS = 2_000` e `BARS_TICK_MS = 2_000` em `apps/worker/src/main.ts`, desde o commit `bbc4a48` (10/11/2026; antes 5 000 e 30 000 ms).
- **Reabrir só se:** medição mostrar que 2 s causa falha (ex.: ponte saturada) ou o investidor pedir outro intervalo.

### LD-013 — Proveniência obrigatória; nada de “ao vivo” sem contrato; timestamp ausente ⇒ “NÃO INFORMADO”
- **Status:** Aceito · **Data:** 09/11/2026 (ADR redigido); formalizado em 12/11/2026 (LD-043) · **Escopo:** toda cotação exibida ou gravada.
- **Fonte:** [ADR-0006](../adr/ADR-market-data-provenance.md); CLAUDE.md §Decisões imutáveis.
- **Evidência:** CLAUDE.md: “Proibido rotular como ‘ao vivo/tempo real’ qualquer dado sem contrato e medição (`isRealtimeVerified` é `false` no MVP)”. ADR-0006 com status “Aceito” desde 12/11/2026 (LD-043).
- **Reabrir só se:** existir contrato de tempo real **e** medição (ADR-0006).

### LD-014 — Nomes de frescor (`dataQuality`) mantidos + estado novo de falha de conexão
- **Status:** Aceito · **Data:** 10/11/2026 · **Escopo:** domínio, telas.
- **Fonte:** GLOSSARY “Qualidade do dado”; RETOMADA (commitada) §1 (Prompt Mestre, decisões do investidor).
- **Evidência:** GLOSSARY: “Decisão de 10/11/2026: mantidos”. RETOMADA: “nomes de frescor ficam (explicar ‘atrasado’, não renomear)”.
- **Reabrir só se:** o investidor pedir.

### LD-015 — Leilão de fechamento somado na barra das 17:54, na gravação
- **Status:** Aceito · **Data:** 11/11/2026 · **Escopo:** coletor, conferência pós-pregão, `bars:check`.
- **Fonte:** ticket 43, “Decisões do investidor (seleção, 11/11/2026)” item 1.
- **Evidência:** ticket 43: “somar o leilão na gravação (banco = histórico do MT5 = XP)”.
- **Reabrir só se:** o histórico do MT5 deixar de somar o leilão (medido) ou a XP passar a exibir candle separado (captura simultânea).

### LD-016 — Etiqueta do último preço como a XP (tick zero)
- **Status:** Aceito · **Data:** 11/11/2026 · **Escopo:** gráfico de preço.
- **Fonte:** ticket 43, decisões item 2.
- **Evidência:** “caixa verde-escura fixa, seta (e linha tracejada) na cor da direção, pela regra do último negócio com tick zero… substitui o `tagTrend` do commit `b9aea19`”.
- **Substitui:** LD-031.
- **Reabrir só se:** o investidor pedir.

### LD-017 — Fechamento anterior de qualquer série = o do lote padrão
- **Status:** Aceito (adendo de ADR aceito) · **Data:** 10/11/2026 · **Escopo:** cabeçalho do gráfico, resultado do dia do BBDC3F.
- **Fonte:** [ADR-0011](../adr/0011-price-chart-mt5-bars.md) “Adendo 10/11/2026 (ticket 40)”.
- **Evidência:** “O fechamento anterior de qualquer série é o do lote padrão (preço de referência da B3, como a corretora)”.
- **Reabrir só se:** documento da B3/corretora mostrar outra referência para o fracionário.

### LD-018 — Virada da referência às 21:50, como a corretora
- **Status:** Aceito · **Data:** 10/11/2026 · **Escopo:** “Fech. anterior” e variação após o pregão.
- **Fonte:** GLOSSARY “Virada da referência”; RETOMADA (commitada) sessão 10.
- **Evidência:** RETOMADA: “decisão final do investidor: ‘o app deve fazer igual à XP’”.
- **Reabrir só se:** captura simultânea mostrar a XP virando em outro horário.

## C. Regras financeiras e telas

### LD-019 — Resultado do dia = DR-07 v2
- **Status:** Aceito · **Data:** 11/11/2026 · **Escopo:** chip do gráfico, Posição, Início.
- **Fonte:** spec 030 DR-07 v2.
- **Evidência:** “decisão do investidor por seleção em 11/11/2026”; provado contra o Home Broker da XP em 11/11 (13,53 ⇒ R$ 8,45; 13,42 ⇒ R$ 0,20).
- **Substitui:** LD-032.
- **Reabrir só se:** caso real com operação no pregão em que a XP (Home Broker, captura simultânea) diverja da fórmula. A tela **Carteira** da XP usa outra conta e não serve de prova.

### LD-020 — Antes do 1º negócio do pregão, o chip mantém o resultado do pregão anterior com a data
- **Status:** Aceito · **Data:** 12/11/2026 · **Escopo:** chip do gráfico.
- **Fonte:** spec 030 DR-07 v2; RETOMADA (commitada) “Decidido (sessão 19…)”.
- **Evidência:** spec 030: “Antes do 1º negócio do pregão (decisão do investidor, 12/11/2026): o badge continua no resultado do pregão anterior com a data”.
- **Reabrir só se:** o investidor pedir. Diferença com a XP (que mostra R$ 0,00) não é defeito.

### LD-021 — Gráfico de preço: candles do MT5 gravados pelo worker + lightweight-charts; Recharts só para gráficos não financeiros
- **Status:** Aceito · **Data:** 10/11/2026 · **Escopo:** tela do ativo.
- **Fonte:** ADR-0011 (substitui em parte ADR-0001).
- **Evidência:** ADR-0011 Decisão 2: “`lightweight-charts@5.2.1`… Recharts continua permitido para gráficos não financeiros”.
- **Substitui:** LD-033.
- **Reabrir só se:** limitação técnica medida da biblioteca (licença, CSP estrita, desempenho) sem contorno.

### LD-022 — Telas com nomes e ordem da XP (para conferir item a item)
- **Status:** Aceito · **Data:** 10/11/2026 · **Escopo:** Início, Posição.
- **Fonte:** GLOSSARY “Rótulos da tela no padrão XP”; RETOMADA (commitada) §1.
- **Evidência:** GLOSSARY: “Decisão de 10/11/2026: a Início usa os nomes do cartão da XP”.
- **Reabrir só se:** o investidor pedir.

### LD-023 — Paleta XP nos dois temas com a marca JFA; tema padrão Automático
- **Status:** Aceito · **Data:** não registrada · **Escopo:** design system.
- **Fonte:** RETOMADA (commitada) §1 “Decisões do investidor (não perguntar de novo)”.
- **Evidência:** “paleta XP nos dois temas com a marca JFA; tema padrão Automático”.
- **Reabrir só se:** falha de contraste AA medida (o `pnpm test` valida AA) ou pedido do investidor.

### LD-024 — “Detalhes” abre a tabela de candles; seta voltar na Posição
- **Status:** Aceito · **Data:** não registrada · **Escopo:** Posição.
- **Fonte:** RETOMADA (commitada) §1.
- **Evidência:** “Decisões antigas que a auditoria NÃO derruba: botão ‘Detalhes’ → tabela de candles e seta voltar na Posição (pedidos do investidor; só registrar tensão)”.
- **Reabrir só se:** o investidor pedir. Revisor pode registrar a tensão de UX como P3, nunca como bloqueio.

### LD-025 — Polling da carteira: 2 s no pregão, 60 s fora
- **Status:** Aceito, **não implementado** (depende do ticket 08) · **Data:** 10/11/2026 (sessão 9) · **Escopo:** web.
- **Fonte:** RETOMADA (commitada) §1, decisões da sessão 9.
- **Evidência:** “polling da carteira: 2 s no pregão, 60 s fora (depende do ticket 08)”.
- **Reabrir só se:** o investidor pedir. Hoje fixo em 2 s: débito conhecido, não achado novo.

## D. Plataforma e operação

### LD-026 — React + Vite como base; Preact só com prova
- **Status:** Aceito · **Data:** 09/11/2026 · **Fonte/Evidência:** [ADR-0001](../adr/0001-react-preact.md) “Status: Aceito (baseline React)”. · **Reabrir só se:** experimento do ticket 31 provar ganho sem regressão.

### LD-027 — Toolchain: TypeScript 6.0.x, TypeORM com `EntitySchema`, env com Node + Zod
- **Status:** Aceito · **Data:** 09/11/2026 · **Fonte/Evidência:** [ADR-0008](../adr/0008-toolchain-and-env.md) “Status: Aceito (ticket 04, 09/11/2026)”. · **Reabrir só se:** incompatibilidade medida.

### LD-028 — Base web: React Router 7, design system em `packages/ui`, Playwright com Chrome local; shadcn/ui + Radix (adendo)
- **Status:** Aceito · **Data:** 09/11/2026 (adendo shadcn/Radix 10/11/2026) · **Fonte/Evidência:** [ADR-0009](../adr/0009-web-ui-foundation.md) “Status: Aceito (ticket 05… decisões do investidor por seleção)”. · **Reabrir só se:** componente incompatível com a CSP estrita (ex.: Radix Dialog/Select — já registrado, Bloco 2 do RETOMADA).

### LD-029 — Login single-user (Argon2id, sessão opaca, CSRF sincronizador); celular serve o build com CSP estrita
- **Status:** Aceito · **Data:** 10/11/2026 · **Fonte/Evidência:** [ADR-0012](../adr/0012-login-and-session.md) “Status: aceito (10/11/2026, decisões do investidor por seleção)”. · **Reabrir só se:** vulnerabilidade demonstrada.

### LD-030 — Portas e ambiente local: API na 3341 (nunca 3333); `pnpm dev` sobe tudo, inclusive o celular; backups fora do repositório, 14 cópias
- **Status:** Aceito · **Data:** 10/11/2026 (porta 3341 e comando único); 11/11/2026 (backups) · **Fonte:** CLAUDE.md §Comandos; spec 080; RETOMADA (commitada) sessões 7 e 11.
- **Evidência:** CLAUDE.md: “API :3341 (nunca 3333: é do ZELO_SECURITY_IA…)”, “decisão de 10/11/2026: um comando só”; RETOMADA sessão 11: pasta e retenção “decididas por seleção”.
- **Reabrir só se:** conflito de porta medido ou pedido do investidor.

### LD-034 — Três seams de teste
- **Status:** Aceito · **Data:** 09/11/2026 · **Fonte/Evidência:** spec 090 §1 “Seams aprovados pelo investidor em 09/11/2026”; Fase 0 Q-G3. · **Reabrir só se:** o investidor aprovar seam novo (skill `tdd`: seam só com acordo).

## D2. Formalizadas na ETAPA 2.1 (12/11/2026, aprovação do investidor; antes LD-P01 a LD-P03)

### LD-042 — Meta de latência MT5 → banco: p95 ≤ 2,5 s
- **Status:** Aceito; **medição contínua ainda não implementada** (instrumentação pendente, com TDD e aprovação) · **Data:** 12/11/2026 · **Escopo:** cadeia MT5 → worker → banco. **Não** mede igualdade com o feed da XP.
- **Fonte:** aprovação do investidor na ETAPA 2.1 (12/11/2026), sobre a medição e a proposta registradas no `RETOMADA.md` local, sessão 20 (antes LD-P01).
- **Definição da métrica:**
  - **Início:** `quote_snapshots.market_timestamp`, horário do negócio no servidor da corretora, em ms.
  - **Fim:** `quote_snapshots.received_at`, relógio do worker na 1ª vez que gravou aquele negócio.
  - **Fora da métrica:** `quote_bars.received_at`, que é a última releitura da barra e não serve para latência. O trecho API → tela também fica fora: não é medido.
- **Termos que não se confundem:**
  - **Latência de coleta:** piso de 0–2 s criado pela leitura a cada 2 s (LD-012). Está dentro da métrica; por isso a meta é 2,5 s e não 2,0 s.
  - **Latência de processamento:** ponte → worker → gravação. Também está dentro da métrica e não é medida à parte.
  - **Idade da cotação (frescor, ADR-0006):** agora − `market_timestamp`, exibida na tela. Cresce quando não há negócio e **não** é latência.
- **Critério:** p95 ≤ 2,5 s por pregão, em 5 pregões consecutivos, cada um com conciliação sem divergência.
- **Relógio:** dia com mínimo < −0,5 s (relógio da corretora adiantado em relação ao PC) é marcado “métrica não confiável (relógio)” e não conta.
- **Amostras:** nenhuma é descartada em silêncio. O “acúmulo” logo após reinício ou reconexão (janela −1 s/+3 s) e os dias não confiáveis são **contados e reportados** (n total, n excluído e motivo), junto com p50, p95, p99, máximo, mínimo, quantas amostras passaram de 5 s e o pior minuto.
- **Aviso na tela:** só com p95 > 5 s numa janela de 10 min no pregão, n ≥ 30, fora dos 3 s após um reinício.
- **Reabrir só se:** medição mostrar que a meta é inviável com o sistema saudável, ou o investidor mudar o intervalo de leitura (LD-012).

### LD-043 — ADR-0006 formalizado como Aceito
- **Status:** Aceito · **Data:** 12/11/2026 · **Escopo:** status do [ADR-0006](../adr/ADR-market-data-provenance.md). As regras técnicas, o histórico e o adendo de 10/11/2026 não mudaram.
- **Fonte:** aprovação do investidor na ETAPA 2.1 (antes LD-P02).
- **Evidência:** linha de status do ADR-0006 e índice [specs/adr/README.md](../adr/README.md).
- **Reabrir só se:** o investidor decidir.

### LD-044 — Status do ADR-0010 reflete a leitura a cada 2 s; texto de 5 s preservado como histórico
- **Status:** Aceito · **Data:** 12/11/2026 · **Escopo:** documentação do [ADR-0010](../adr/0010-mt5-realtime-via-broker.md). Nenhuma mudança no worker nem no MT5.
- **Fonte:** aprovação do investidor na ETAPA 2.1 (antes LD-P03), condicionada à configuração confirmar 2 s.
- **Evidência da condição:** `REALTIME_TICK_MS = 2_000` e `BARS_TICK_MS = 2_000` em `apps/worker/src/main.ts`; o commit `bbc4a48` (10/11/2026) trocou 5 000 → 2 000 e 30 000 → 2 000.
- **Reabrir só se:** o intervalo no código mudar (LD-012).

## E. Substituídas (histórico — não usar como regra)

### LD-031 — Cor da etiqueta pela regra `tagTrend` (último candle fechou ≥ abertura ⇒ verde)
- **Status:** Substituído por LD-016 · **Data:** 10/11/2026 → substituída em 11/11/2026 · **Fonte:** RETOMADA (commitada) sessão 10; ticket 43.

### LD-032 — Resultado do dia DR-07 original (`qtyAtSessionOpen × (price − previousClose)`)
- **Status:** Substituído por LD-019 · **Data:** 09/11/2026 → 11/11/2026 · **Fonte:** spec 030 DR-07. Sem operação no pregão as duas fórmulas coincidem.

### LD-033 — Recharts para o gráfico de preço
- **Status:** Substituído por LD-021 · **Data:** 09/11/2026 → 10/11/2026 · **Fonte:** ADR-0001 (contexto); ADR-0011 “Substitui em parte”.

### LD-035 — brapi Gratuito como fonte intradiária primária (coleta a cada 15 min)
- **Status:** Substituído por LD-010 · **Data:** 09/11/2026 → 10/11/2026 · **Fonte:** ADR-0005 Decisão 1; ticket 09 (`wontfix`). O nome do branch `ticket/09-brapi` é histórico.

### LD-036 — Leitura do MT5 a cada 5 s
- **Status:** Substituído por LD-012 · **Data:** 09/11/2026 → 10/11/2026 · **Fonte:** ADR-0010 (linha de status e Decisão 3).

### LD-037 — Conta Clear separada no MT5
- **Status:** Substituído por LD-011 · **Data:** 09/11/2026 (substituída no mesmo dia) · **Fonte:** ADR-0010 §“Clear (09/11/2026, seleção)”.

## F. Propostas (não protegidas — podem ser discutidas com evidência)

| ID | Proposta | Fonte | Status do arquivo |
|---|---|---|---|
| LD-038 | Transporte: fetch + TanStack Query no MVP; SSE depois; WebSocket rejeitado | [ADR-0003](../adr/0003-fetch-sse-websocket.md) | Proposto (benchmark R-04 / ticket 27 pendente) |
| LD-039 | Web Push padrão com VAPID | [ADR-0004](../adr/0004-web-push-vapid.md) | Proposto (homologação A-07 pendente) |
| LD-040 | COTAHIST (fechamento oficial) + entrada manual (parte não substituída do ADR-0005) | [ADR-0005](../adr/0005-market-data-provider.md) | Proposto |
| LD-041 | Notícias: CVM Dados Abertos IPE + entrada manual | [ADR-0007](../adr/0007-news-sources.md) | Proposto |

## G. Pendentes de confirmação do investidor

Nenhuma pendência aberta. Histórico das pendências (IDs `LD-Pnn` não são reutilizados):

| ID | Assunto | Situação |
|---|---|---|
| LD-P01 | Meta de latência p95 ≤ 2,5 s | Resolvida em 12/11/2026 ⇒ **LD-042** (Aceito) |
| LD-P02 | Promover o ADR-0006 a Aceito | Resolvida em 12/11/2026 ⇒ **LD-043** (Aceito) |
| LD-P03 | Atualizar a linha de status do ADR-0010 | Resolvida em 12/11/2026 ⇒ **LD-044** (Aceito; configuração de 2 s conferida no código) |

**Próximo ID livre:** LD-045 (pendentes usam `LD-P04` em diante).
