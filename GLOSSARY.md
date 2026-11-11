# Glossário — BBDC Monitor

| Termo (UI, pt-BR) | Identificador (código) | Definição |
|---|---|---|
| Tarja | `Tarja` (`tone`: `ambar` · `vermelha` · `preta`) | Faixa de ponta a ponta que aparece só quando o plano pede revisão: âmbar = avaliar, vermelha = revisar risco, preta = dados insuficientes. Termo do design (DESIGN.md), mantido em pt-BR no código por ser nome próprio do sistema visual. |
| Pergunta da bula | `Section.question` | Título de seção em forma de pergunta (“O que o plano diz hoje?”); nunca há rótulo acima. |
| Linha de bula | `Fact` / `FactList` | Rótulo · pontilhado-guia · valor, com subtítulo opcional explicando a base do número. |
| Tema | `ThemePreference` (`dark` · `light` · `system`) | Preferência visual do aparelho (Escuro, Claro, Automático); não é dado do plano e não vai ao servidor. |
| Posição | `Holding` | Quantidade e custo de um ativo derivados do livro de transações. |
| Lançamento | `Transaction` | Compra, venda, provento, ajuste ou evento corporativo registrado manualmente. Imutável; correção = estorno. |
| Livro de caixa | `CashLedgerEntry` (`BUDGET_SET` · `OPENING_BALANCE` · `CASH_RECONCILIATION`) | Movimento de saldo não aplicado/orçamento. Reconciliação = ajuste auditável, nunca edição do saldo. |
| Carteira | `Portfolio` (`computePortfolio`) | Posições + caixa derivados só dos livros e do preço elegível. Preço médio da corretora nunca entra. |
| Caixa / saldo não aplicado | `CashPosition` (`unappliedBalance`, `budget`, `reconciledAt`) | Dinheiro do orçamento ainda não aplicado (R$ 486,56 após a reconciliação de 09/11/2026, DR-02). |
| Custo total efetivo | `actualTotalCost` | Valor efetivamente desembolsado (R$ 508,40 no seed). |
| Custo médio | `averageCost` | `actualTotalCost ÷ quantity` (R$ 12,71). |
| P&L bruto (não realizado) | `grossPnl` | `quantity × latestEligiblePrice − actualTotalCost`. |
| P&L realizado | `realizedPnl` | Resultado de vendas, separado do bruto. |
| Resumo do dia | `quote.session` | Dados do pregão da série no gráfico (ticket 40), na ordem do app da corretora: **Fechamento anterior** (sempre o do lote padrão, preço de referência da B3) · **Abertura** (1º negócio do pregão, no leilão de abertura) · **Máxima/Mínima do dia** (de todo o pregão) · **Fechamento** (último negócio; com o pregão aberto é “Preço atual”). Não confundir com o OHLC de um candle. |
| Volume do dia | `quote.session.volume` / `turnoverEstimate` | **Ações negociadas** no pregão (exato, soma das barras de 1 min = MT5) e **volume financeiro estimado** (ações × fechamento de cada minuto, sempre com “≈”; a “Vol. Negociado” da corretora é o oficial). A “Qtd. Negociada” da corretora é o **número de negócios** (ticket 39). |
| Virada da referência | `referenceRolledOver` | Às **21:50** de São Paulo (como a corretora), o fechamento do dia do lote padrão passa a ser o “Fech. anterior” do pregão seguinte e a variação fica 0,00%; “Como foi o dia” mantém o anterior real (`session.previousClose`). |
| Resultado do dia | `dayResult` | Variação desde o fechamento anterior (DR-07). Em `GET /portfolio` vem em `holdings[].day` (ticket 36): mesmo preço que marca a posição, base = última barra M1 do **lote padrão** antes do pregão da cotação; % sobre `quantidade × fechamento anterior` (a XP divide pelo valor aplicado: −1,12% no app = −1,18% na XP para −R$ 6,00). `null` sem cotação, sem fechamento anterior ou sem posição na abertura. |
| Posição (tela) | `/posicao` | Tela compacta da carteira (ticket 36), formato do cartão “Carteira” do app da corretora com a marca JFA: **Conselheiro JFA** → Total em Bolsa de Valores (resultado total, resultado do dia, Valor aplicado) → Meus ativos (cartão com Detalhes e Ver no gráfico; nunca “Negociar”). Mesma consulta da Início. Não confundir com **Posição** (linha) = `marketValue`. |
| Rótulos da tela no padrão XP | — | Decisão de 10/11/2026: a Início usa os nomes do cartão da XP para conferir item a item. **Preço médio** (tela) = Custo médio `averageCost` R$ 12,71, **nunca** o preço médio da corretora (R$ 12,65); **Preço atual** = preço elegível; **Posição** (tela) = `marketValue`; **Resultado total** (tela) = P&L bruto não realizado `grossPnl`, distinto do Resultado do dia; **Valor aplicado** (tela) = Custo total efetivo `actualTotalCost`. |
| Credencial | `AppCredential` (`app_credential`) | A senha única do investidor para entrar no app, guardada só como hash Argon2id; definida/trocada por `pnpm auth:senha`. Não tem relação com a senha da XP ou do MT5, que nunca entram no app. |
| Sessão | `AuthSession` (`auth_sessions`) | Acesso de um aparelho depois do login: cookie `__Host-bbdc_session` opaco (banco guarda só o SHA-256), 30 dias renovando com o uso, com token CSRF próprio. “Sair deste aparelho” encerra só ela (ADR-0012). |
| Espera progressiva | `lockoutAfter` | Depois de 5 senhas erradas, o login fica fechado por 1 min, dobrando a cada nova série até 15 min; `pnpm auth:senha` zera. Mensagem sempre genérica. |
| Conferência das barras | `reconcileBars` · job `bars.reconcile` · `pnpm bars:check` | Depois de cada pregão (fechamento + 30 min, ou na próxima subida do worker, alcançando até 5 pregões perdidos), o dia inteiro do MT5 é relido e comparado com o banco: **faltando** (MT5 tem, banco não ⇒ regravado), **divergente** (OHLCV diferente ⇒ regravado, salvo a última barra ambígua), **só no banco** (acusado, nunca apagado). Minuto ausente nos dois = sem negócio, **não** é buraco. `bars:check` faz o mesmo só lendo. |
| Leilão somado | `foldClosingAuction` · `pnpm bars:fold-auction` (ticket 43) | Negócios a partir do call de fechamento (17:55) ficam **somados na última barra antes do call** (17:54), como o Home Broker e o histórico do MT5 (10/11/2026: 7.300 + 964.700 = 972.000). Ao vivo o terminal entrega o leilão num candle próprio (18:05); coletor, conferência e `bars:check` aplicam a mesma regra antes de gravar/comparar. Barra de leilão separada no banco (dado antigo/backup restaurado) é **acusada**; só sai com `pnpm bars:fold-auction` (simulação, trava contra o histórico do MT5, backup, aprovação). |
| Etiqueta do último preço | `lastPriceTagColors` · `trendAt` (ticket 43) | Como a XP: **caixa verde-escura fixa** com o preço em branco; **seta e linha tracejada** na direção do último negócio pela regra do **tick zero** (sem mudança de preço, herda a última direção; nunca alta por padrão). A caixa não indica direção. |
| Backup conferido | `createBackup` · job `db.backup` · ficha `.json` | Dump do banco (`pnpm db:backup` ou worker 1×/pregão) que só vale depois de restaurado num banco limpo com todas as tabelas iguais à ficha (linhas + md5; sha256 do arquivo). Fica fora do repositório (`BACKUP_DIR`), 14 cópias. |
| Cotação | `Quote` | Preço normalizado com proveniência e frescor. |
| Snapshot de cotação | `QuoteSnapshot` | Cotação persistida, imutável. |
| Preço elegível | `latestEligiblePrice` | Último preço válido por `marketTimestamp` (DR-04). No contrato de `GET /portfolio` aparece como `mark.price` (e `markPrice` no domínio). |
| Cotação MT5 | fonte `MT5` (`Mt5Provider`, `apps/mt5-bridge`) | Último negócio lido do MetaTrader 5 da corretora do investidor (não XP) a cada 5 s no pregão. “Horário do tick” = última atualização de preços (MQL5). Sem “ao vivo” até verificação (ADR-0010). |
| Cotação manual | fonte `MANUAL` (`parseManualQuote`, `pnpm quote:manual`) | Preço de BBDC3 lote padrão digitado pelo investidor com horário obrigatório (São Paulo) que vira o `marketTimestamp` (ADR-0005). Sem atraso declarado; nunca “ao vivo”. |
| Lote padrão / Fracionário | `MarketSegment.LOTE_PADRAO` / `FRACIONARIO` | BBDC3 / BBDC3F. |
| Status do mercado | `MarketStatus` (`marketClock`, `B3_CALENDAR`) | `PRE_ABERTURA`, `ABERTO`, `CALL_FECHAMENTO`, `FECHADO`, `SEM_PREGAO`, no horário de São Paulo. Data fora do calendário cadastrado ⇒ “não configurado” (nada é suposto). |
| Qualidade do dado | `DataQuality` (`classifyFreshness`) | `AO_VIVO_VERIFICADO`, `ATRASADO`, `ULTIMO_FECHAMENTO`, `DESATUALIZADO`, `INDISPONIVEL`. Decisão de 10/11/2026: **mantidos** (equivalem a `REALTIME_VERIFIED`, `DELAYED`, `LAST_CLOSE`, `STALE`, `NO_DATA` do Prompt Mestre); falta o estado de **falha de conexão** com o MT5, separado de “sem dado” — entra no ticket 07. |
| Horário do negócio | `marketTimestamp` | Horário a que o preço se refere (pode ser `null` ⇒ “NÃO INFORMADO”). |
| Horário da coleta | `receivedAt` | Quando nosso backend recebeu o dado. |
| Atraso | `quoteDelaySeconds` | `receivedAt − marketTimestamp`. |
| Idade | `quoteAgeSeconds` | `agora − marketTimestamp`. |
| Provedor | `MarketDataProvider` | Adapter de fonte de cotação (MT5 = padrão, COTAHIST, manual, fake). A brapi foi removida em 10/11/2026; snapshots `BRAPI` antigos são só histórico e nunca marcam a posição. |
| Plano | `InvestmentPlan` | Conjunto versionado de faixas e regras (`planVersion`). |
| Faixa / gatilho | `PlanBand` / `AlertRule` | Condição de preço que gera um rótulo de triagem. |
| Rótulo de triagem | `RecommendationLabel` | `MANTER`, `AVALIAR_COMPRA`, `AVALIAR_VENDA`, `REVISAR_RISCO`, `DADOS_INSUFICIENTES`. **Nunca uma ordem.** Decisão de 10/11/2026: ficam os 5 (`DADOS_INSUFICIENTES` = `SEM_DADOS_SUFICIENTES` do Prompt Mestre); **mercado fechado não é rótulo**, é o Status do mercado exibido junto (ticket 08). |
| Base de avaliação | `EvaluationBasis` | `CLOSE` (fechamento, confirmado) ou `INTRADAY_DELAYED` (preliminar). |
| Evento de alerta | `AlertEvent` | Ocorrência deduplicada por `dedupKey`. |
| Episódio | `episodeStart` | Período entre cruzar um limite e rearmar pela histerese. |
| Revisão extraordinária | `REVISAO_EXTRAORDINARIA` | Revisão disparada por notícia material confirmada pelo usuário. |
| Outbox de notificação | `NotificationOutbox` | Fila transacional de pushes a entregar. |
| Entrega | `NotificationDelivery` | Tentativa de push com status e código HTTP. |
