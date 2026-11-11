# ADR-0011 — Gráfico de preço: candles do MT5 gravados pelo worker, desenhados com lightweight-charts

**Status:** aceito (10/11/2026, decisões do investidor por seleção) · **Substitui em parte:** ADR-0001 (Recharts para o gráfico de preço) · **Relaciona:** ADR-0006 (proveniência), ADR-0010 (MT5 fonte padrão), ticket 17.

## Contexto
- O investidor quer o gráfico da tela do ativo no **modelo do Home Broker da XP** (referência: captura da tela do PC em 10/11/2026 10:45): candles verdes/vermelhos em fundo escuro, eixo de preço à direita, etiqueta e linha tracejada no último preço, OHLCV do candle no topo (Abr/Máx/Mín/Fch/Vol), seletor de tempo (“1 minuto”), ícones de tipo de gráfico, separador de dia e pregões emendados (sem buraco à noite), linha da posição.
- Público: do **leigo ao trader**. Padrão sempre **candle**; o usuário pode trocar para **linha, área e barras OHLC**.
- Fonte: o MT5 (ADR-0010) já expõe barras por `copy_rates_*` (só leitura de mercado). A brapi foi removida; COTAHIST (ticket 10) segue como fechamento oficial.
- Recharts (ADR-0001) não tem candle nativo nem pan/zoom de série temporal financeira.

## Decisão
1. **Dados:** a ponte ganha `GET /rates?symbol=&from=&to=` (barras M1, horário cru do servidor, preços/volume reais, só `BBDC3`/`BBDC3F`, só 127.0.0.1). O **worker** copia as barras M1 para a tabela `quote_bars` (idempotente por `symbol, market, source, bar_start`; a barra corrente é atualizada até fechar). A **API** expõe `GET /api/v1/bars?symbol=&timeframe=&range=` e agrega no servidor `1m, 5m, 15m, 1h, 1D` a partir do M1 (OHLC por regra: abertura = 1ª, máxima = máx, mínima = mín, fechamento = última, volume = soma), sempre com fonte e horário do último dado. Gráfico funciona com o MT5 fechado (histórico do app).
2. **Biblioteca:** `lightweight-charts@5.2.1` (TradingView, Apache-2.0, dependência única `fancy-canvas`), carregada **sob demanda** só na tela do ativo. A licença exige atribuição: link discreto “TradingView” no gráfico (opção `attributionLogo` padrão). Recharts continua permitido para gráficos não financeiros.
3. **UI (leigo → trader):** abre em **candle** (verde = fechou acima da abertura, vermelho = abaixo; cores de `tokens.css`, nunca só cor: legenda em texto e sinal ▲/▼), volume embaixo, OHLCV do candle sob o cursor/toque, linha tracejada do último preço com etiqueta, **linha do custo médio R$ 12,71** (o que o home broker não mostra) e, depois do ticket 14, as faixas do plano. Legenda curta que ensina a ler o candle; **tabela alternativa acessível** com as mesmas barras; navegação por teclado; selo de fonte e idade (ADR-0006, nunca “ao vivo”).
4. **Preço médio da XP (R$ 12,65) e o “preço de referência do dia” da boleta (13,42) nunca viram linha de custo.**

**Adendo 10/11/2026 (ticket 40):** sem cursor, o cabeçalho mostra o **dia** (fech. anterior, abertura, máxima, mínima, fechamento/atual) a partir de `quote.session`, calculado no servidor sobre o pregão inteiro; com o cursor, o candle. O **fechamento anterior de qualquer série é o do lote padrão** (preço de referência da B3, como a corretora e o MT5 calculam a variação do BBDC3F).

## Consequências
- Tabela nova ⇒ migration revisada + `TRUNCATE` em `prepareTestDatabase`.
- Bundle: o gráfico não entra no carregamento inicial (budget do ticket 28).
- Sem MT5 e sem histórico ⇒ estado vazio explicando o motivo; nunca interpolar barras ausentes.

## Adendo 11/11/2026 — leilão de fechamento somado na gravação (ticket 43)
- **Decisão do investidor (seleção):** o banco guarda as barras M1 **como o histórico do MT5 e o Home Broker**: negócios a partir do call (17:55) somados na última barra antes dele (`foldClosingAuction`, domínio). Ao vivo o terminal entrega o leilão num candle próprio (18:05), que não é gravado separado.
- O coletor, no call e depois dele, lê desde 30 min antes do call (a última barra do pregão vem junto). Conferência pós-pregão e `pnpm bars:check` aplicam a mesma regra ao MT5 antes de comparar; barra separada no banco é acusada, nunca apagada sozinha.
- Correção de histórico só por `pnpm bars:fold-auction`: simulação por padrão; `--aplicar` exige plano igual ao histórico do MT5 do dia (`planConflicts`, trava contra somar duas vezes), backup conferido, transação (`rewriteBars`) e registro `bars.correction` no `job_runs`. 10/11/2026 corrigido assim (aprovado).
- Volume, máxima, mínima, abertura e fechamento do dia não mudam; o “Último negócio” (18:05:31) continua sendo o horário real do negócio.
