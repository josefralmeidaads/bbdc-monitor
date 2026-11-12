# ADR-0010 — Cotação em segundos via MetaTrader 5 da corretora do investidor

- **Status:** Aceito pelo investidor em 09/11/2026 (seleção: “MT5 via corretora”).
- **Situação atual** (atualizada em 12/11/2026 com aprovação do investidor, ETAPA 2.1; registro LD-044):
  - Leitura do MT5 (cotação e barras) a **cada 2 s** no pregão, decisão de 10/11/2026 (seção “leitura a cada 2 s” abaixo). Configuração conferida no código: `REALTIME_TICK_MS = 2_000` e `BARS_TICK_MS = 2_000` em `apps/worker/src/main.ts`, desde o commit `bbc4a48` (10/11/2026; antes 5 000 e 30 000 ms).
  - MT5 = fonte padrão, brapi removida (10/11/2026).
  - Ligação real feita (ticket 34 `done` em 10/11/2026).
- **Status original (09/11/2026, histórico):** “Aceito pelo investidor em 09/11/2026 (seleção: ‘MT5 via corretora’, atualização a cada 5 s). Ligação real pendente do login do MT5 numa corretora com B3.”
- **Complementa:** [ADR-0005](0005-market-data-provider.md) (brapi, COTAHIST, manual) e [ADR-0006](ADR-market-data-provenance.md) (proveniência).
- **Base:** [R-03](../research/2026-11-09-r03-brapi-poc.md) e pesquisa da sessão de 09/11/2026.

## Contexto
O investidor quer acompanhar BBDC3 “como na XP”, em segundos. Pesquisa de 09/11/2026:
- brapi Gratuito declara ~30 min (medido hoje: 35 s a ~5 min, sem garantia); Yahoo/`yfinance` = 15 min (medido: 17:05 às 17:20); páginas da B3 e TradingView grátis = 15 min.
- B3 em tempo real é dado licenciado. De graça e dentro da licença, só pela **plataforma da corretora para o próprio cliente**. O MetaTrader 5 é oferecido por corretoras B3 (Clear: conta real com MT5 gratuita; Genial: “custo zero” com condições; Rico: isento para clientes — termos a confirmar).
- Websockets internos de portais (TradingView, Investing) = engenharia reversa e bypass de licença ⇒ **proibido** (CLAUDE.md) e, no plano grátis, nem é tempo real. XP ⇒ proibida (sem integração, sem credenciais).

## Decisão
1. Nova fonte `MT5` (`plan: "CORRETORA"`, atraso declarado `null`): terminal MetaTrader 5 da corretora do investidor (conta XP autorizada em 09/11/2026; ver abaixo), aberto e logado pelo investidor no próprio PC.
2. **Ponte local** `apps/mt5-bridge/bridge.py` (Python 3.12, pacote oficial `MetaTrader5==5.0.6231`): HTTP **só em 127.0.0.1**, só `BBDC3`/`BBDC3F`, `GET /tick` e `GET /health`. Nunca lê, guarda ou devolve login, senha, conta, saldo ou ordens; não chama nada de negociação. Preço e horário = **último tick de negócio** (`copy_ticks_range(..., COPY_TICKS_TRADE)` a partir do início da última barra M1, que no MT5 absorve o leilão das 18:05); o horário do `symbol_info_tick` nunca é usado (muda com bid/ask e volta a 17:54 de manhã — ticket 34, 10/11/2026). Sem nenhum negócio no histórico ⇒ 404 `NO_TRADES`; negócio de pregão anterior volta com o **horário real dele** e a idade é decidida no worker. Barra sem ticks ⇒ fechamento da barra com o início do minuto (idade conservadora). Só aceita gráfico por negócio (`chart_mode` LAST); por bid ⇒ 503 `CHART_MODE_NOT_LAST` (nunca usa bid/ask como preço). Barras/ticks `None` ⇒ 503 `TICKS_UNAVAILABLE`.
3. **Worker:** `Mt5Provider` (porta `MarketDataProvider`, timeout 2 s) + `RealtimeCollector` a cada **5 s** só em `ABERTO`/`CALL_FECHAMENTO`; grava snapshots (unique por horário ⇒ repetição é no-op); `/health` `checks.quotes.realtime` registra só mudanças de estado. ~~A brapi segue a cada 15 min como reserva~~ (removida em 10/11/2026, ver abaixo); o preço elegível é o mais recente por `marketTimestamp`, nunca `BRAPI` nem (fora de dev) `FAKE`.
4. **Horário:** o MT5 entrega o horário do **servidor da corretora** “como se fosse UTC”. `MT5_SERVER_UTC_OFFSET_HOURS` (padrão −3) converte; offset errado aparece como 3 h de idade ou horário no futuro, nunca silencioso. `timestampSemantics = UNKNOWN`: no caminho normal é o horário do negócio, mas o fallback usa o início do minuto da barra e a semântica do servidor (MQL5 “time of the last prices update”) não é contratual.
5. **Rótulo:** selo “MT5 · corretora”, “horário do tick” com segundos. **Nada de “ao vivo/tempo real” ainda**: `isRealtimeVerified` continua `false` e a qualidade segue `classifyFreshness` (atraso declarado `null` ⇒ limite de 10 min). Habilitar `AO_VIVO_VERIFICADO` exige (a) confirmar com a corretora que o feed B3 do MT5 é tempo real e (b) medir contra a XP; será outro ADR.
6. Desligado por padrão: `MT5_ENABLED=false`. Variáveis em `packages/config` (`MT5_BRIDGE_URL` só aceita `http://127.0.0.1:<porta>`).

## Decisão do investidor — Clear (09/11/2026, seleção)
A Clear pertence ao grupo XP (o MT5 mostra “Clear (XP Investimentos CCTVM)”). O investidor autorizou **conta Clear separada, só para ler cotação**: login e senha da Clear ficam só no terminal MT5 (de preferência a **senha de investidor**, somente leitura), o app nunca recebe credencial, nada da conta XP do investidor é usado e nenhuma ordem é enviada. A proibição do CLAUDE.md sobre credenciais/integração **da conta XP** continua valendo. O servidor `ClearInvestimentos-DEMO` não oferece demo pelo MT5 (“no demo/preliminary groups on server side”, Diário de 09/11/2026 17:40).

## Decisão do investidor — conta XP no MT5 (09/11/2026, seleção, substitui a anterior)
Ao saber que a conta XP não dá acesso à Clear, o investidor escolheu **usar o login da própria conta XP no MT5** e mudar a regra do CLAUDE.md. Limites que continuam valendo: credenciais **só dentro do terminal MT5** (nunca no app, `.env`, banco, logs ou chat); **senha de investidor (somente leitura)** fortemente recomendada; a ponte só chama `terminal_info`, `symbol_select`, `symbol_info`, `symbol_info_tick`, `copy_rates_from_pos` e `copy_ticks_range` — todas de leitura de mercado (nenhuma função de conta, posição ou ordem; ampliado em 10/11/2026, ticket 34); nada de scraping, cookies ou tokens da XP. Possível custo/condição da XP para liberar o MT5: decisão do investidor antes de contratar.

## Decisão do investidor — MT5 como fonte padrão, brapi removida (10/11/2026, seleção)
Depois da medição no pregão (ticket 34: simulador MT5 = Home Broker da XP ao segundo) e do achado de que a brapi Gratuita carimbava horário recente em preço velho (10:15:41 ainda 13,42 com `regularMarketTime` 10:14:30, mercado em 13,55; `previousClose` de 06/11), o investidor decidiu: **MT5 é a fonte padrão sempre; a brapi sai do app.** Feito: coleta e adapter da brapi removidos do worker; `BRAPI_TOKEN` fora do schema; `MT5_ENABLED` passa a `true` por padrão (`false` desliga); `/health` mostra só o estado do MT5; snapshots `BRAPI` antigos ficam no banco como histórico e **nunca marcam a posição** (`NEVER_MARKS`). Fontes restantes: MT5 (intradiário), COTAHIST (fechamento oficial, ticket 10), manual e fake (dev). Sem MT5 no ar, a Início mostra a última cotação gravada com a idade real e “MT5 sem resposta”.

## Decisão do investidor — leitura a cada 2 s (10/11/2026, seleção)
Pedido: "o mais próximo possível do MT5". Medido em 10/11/2026 ~12h13 (60 s, `lag.mjs` ponte × `GET /bars`): com o worker gravando as barras a cada 5 s (antes 30 s), a API ficou em média **2,0 s** atrás da ponte (máx. 4,0 s); antes, a tela do ativo ficava até ~60 s atrás (barras a cada 30 s + busca a cada 30 s). Escolhido **2 s** (recomendado; opções: 1 s, 2 s, manter 5 s): worker lê cotação e barras a cada 2 s; a tela do ativo pede só o incremento (`GET /bars?since=`, ~1 KB) a cada 2 s e o histórico inteiro a cada 5 min; o Início lê a carteira a cada 2 s. Snapshot repetido não vira linha (chave pelo horário do negócio). Continua sendo polling, nunca rotulado "tempo real" (ADR-0006).

## Consequências
- Depende do PC do investidor ligado com o MT5 aberto e logado durante o pregão (Windows; o pacote Python só fala com terminal Windows/Wine).
- Plano de 3–6 meses continua decidindo por **fechamento** (DR-08..10): o intradiário em segundos é informativo.
- Teste real feito em 09/11/2026 com o terminal **sem login**: `initialize` ⇒ `IPC timeout` (10–65 s); a ponte foi ajustada para reconectar no máximo a cada 30 s com limite de 5 s.
- Chaves/credenciais da MetaQuotes ou da corretora **não** são usadas pelo app; se coladas em chat, revogar.
