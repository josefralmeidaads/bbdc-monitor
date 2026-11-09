# 34: Cotação em segundos via MetaTrader 5 da corretora

**What to build:** com o MT5 de uma corretora B3 (não a XP) aberto e logado, a Início mostra a cotação de BBDC3 atualizada a cada 5 s com selo “MT5 · corretora” e horário do tick em segundos; a brapi segue como reserva.

**Blocked by:** 09 · login do investidor no MT5 de uma corretora com B3

**Status:** in-progress (ligado no simulador XP; falta medir no pregão contra o Home Broker)

- **Prioridade/estimativa:** P1 · 5 pts · **ADR:** [0010](../../adr/0010-mt5-realtime-via-broker.md)

**CA:**
- [x] Ponte só em 127.0.0.1, só BBDC3/BBDC3F, sem dados de conta; sem negócio ⇒ 404 (nunca bid/ask como preço).
- [x] Worker consulta a cada 5 s só no pregão; repetição é no-op; `/health` mostra conectado/caiu sem uma linha a cada 5 s.
- [x] Terminal fechado/deslogado ⇒ aviso e brapi como reserva; reconexão no máximo a cada 30 s (5 s de limite).
- [x] UI: selo “MT5 · corretora”, “horário do tick” com segundos, sem “ao vivo/tempo real”.
- [x] Ligação real: `GET /tick?symbol=BBDC3` com o MT5 logado (simulador `XPMT5-DEMO`, 09/11 18:19); fuso do servidor conferido: Brasília (−3).
- [ ] Medição contra a XP (3 capturas) antes de qualquer rótulo “ao vivo” (novo ADR).
**Testes:** ponte (unittest, 8), `Mt5Provider` (10), `RealtimeCollector` (8), config, integração (`/health` + migration `AddMt5QuoteSource`), E2E (selo MT5 e status).

## Comments
- 09/11/2026: decidido pelo investidor (seleção) depois de pedir tempo real grátis. Pesquisa: nenhuma API pública gratuita entrega B3 em tempo real; Yahoo medido em 15 min; brapi medida entre 35 s e ~5 min (sem garantia). Saídas reais: `pnpm test` 206/206 · `test:integration` 23/23 · `test:mt5-bridge` 8/8 · `test:e2e` 99 + 1 pulado · typecheck 10/10 · lint 0 · build ok · audit 0 · `db:migrate` aplicou `AddMt5QuoteSource1794400000000`. Smoke com o MT5 aberto **sem login** (servidor demo MetaQuotes, sem B3): `initialize` ⇒ `(-10005, 'IPC timeout')` em 10,8 s e 64,8 s (com `path`); motivou o `TerminalLink`.
- 09/11/2026 ~18h: investidor ativou “Meta Trader” na Autorização de Roteamento e **contratou o MetaTrader 5 (grátis) na aba Automações** da XP (“Plataforma contratada”; dados de acesso chegam por e-mail). Antes disso, logins com o número da conta no `XPMT5-PRD` deram `Invalid account` (usuário MT5 ainda não existia). Próximo: logar com os dados do e-mail, conferir “authorized on XPMT5-PRD”, de preferência com senha de investidor; então ponte + fuso + `MT5_ENABLED=true`. Alternativa sem risco à conta real, se a XP liberar: “MetaTrader 5 (Simulador)” (`XPMT5-DEMO`), latência a medir.
- 09/11/2026 ~18h10: investidor contratou também o **MetaTrader 5 (Simulador)**; o MT5 real aparece “Contratada · Conta netting”. Plano: conectar primeiro o **simulador** (sem acesso ao dinheiro) e medir no pregão de 10/11 contra o Home Broker; se atrasado, usar o real (`XPMT5-PRD`) com senha de investidor.
- 09/11/2026 18:19–18:21 (pós-pregão): investidor logou o **simulador** (`XPMT5-DEMO`, “Conta Demo · Netting”). Ponte: `/health` ⇒ `terminalConnected: true`; 1º `/tick` ⇒ `NO_TRADES` (símbolo recém-adicionado ainda sem tick); diagnóstico direto: BBDC3 `last 13.42`, `bid 13.41`, `ask 13.43`, tick 18:06:14 (servidor em horário de Brasília ⇒ offset −3 confirmado); BBDC3F `last 13.38`; `session_close 13.03` e `price_change 2.99%` ⇒ no simulador `session_close` é o **fechamento anterior** (candidato a `previousClose` no ticket 13). **Furo achado com dado real:** o leilão de fechamento sai depois das 18h (18:05–18:06) e o coletor parava às 18:00 ⇒ janela pós-fechamento de 30 min (teste visto vermelho antes). `MT5_ENABLED=true` no `.env`; worker recarregado ⇒ `/health` `realtime: succeeded` e `GET /portfolio` ⇒ **13,42 · MT5 · ULTIMO_FECHAMENTO · R$ 536,80 · +R$ 28,40 (+5,59%)**.
- 09/11/2026 18h25–18h30: `pnpm dev` passa a subir a ponte (`apps/mt5-bridge` virou pacote do workspace; `dev.mjs` fica ocioso, sem derrubar nada, quando `MT5_ENABLED` ≠ true, sem `.venv` ou com a ponte já aberta noutro terminal; testados os 3 modos + subida real na porta 3341). Validação final contra prints da XP (18:22): preço 13,42, posição R$ 536,80, +R$ 28,40 (5,59%), caixa R$ 486,56 — idênticos. Saídas: `pnpm test` 207/207 · `test:integration` 23/23 · `test:mt5-bridge` 8/8 · `test:e2e` 99 + 1 pulado (1ª rodada falhou só porque o investidor reiniciou o `pnpm dev` no meio) · typecheck 10/10 · lint 0 · build ok · audit 0. **Bug conhecido para a próxima sessão:** `time_msc` do tick muda com bid/ask sem negócio ⇒ usar `COPY_TICKS_TRADE` (handoff §2.A).
