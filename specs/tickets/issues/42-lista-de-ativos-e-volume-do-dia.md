# 42: Lista de ativos, volume do dia e cabeçalho “Dia + Candle” como o Home Broker

**What to build:** o investidor comparou o app com o Home Broker (prints de 10/11/2026, 19:27–22:00) e pediu os mesmos dados, com a mesma confiabilidade: o cabeçalho da XP mostra um **candle** (o último em que o mouse passou; fica fixo), a “Lista de ativos” mostra o **dia** de BBDC3 e BBDC3F com volume; o eixo da XP tem 2 casas.

**Blocked by:** —

**Status:** done (10/11/2026, sessão 10)

- **Prioridade/estimativa:** P1 · 3 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md) · origem: prints do investidor (Home Broker + app)

**Decisões do investidor (seleção, 10/11/2026):** cabeçalho em duas linhas “Dia + Candle”; eixo com **2 casas**; volume = **ações exatas + financeiro estimado com “≈”**; **depois: “o app deve fazer igual à XP”** — virada da referência às 21:50, candle em branco sem mouse, sem horário visível no candle e valores coloridos pela direção do candle.

**CA:**
- [x] `GET /bars` → `quote.session.volume` (ações do pregão, soma das barras M1) e `quote.session.turnoverEstimate` (Σ ações × fechamento do minuto; domínio `estimateTurnover`).
- [x] Cabeçalho: linha **Dia** (Fech. ant., Abr, Máx, Mín, Fch/Atual, Vol. negociado ≈ R$) — valores da Lista de ativos — e linha do **candle** igual ao Home Broker: “Abr – Máx – Mín – Fch – Vol –” até o mouse passar num candle, que **fica** ao sair; sem horário visível (só para leitor de tela); valores verdes (alta), vermelhos (queda) ou neutros (doji); Vol em ações “2,10K”.
- [x] **Virada às 21:50** (`referenceRolledOver`, domínio): `quote.previousClose` passa a ser o fechamento do dia do **lote padrão** e a variação 0,00% (BBDC3F contra ele: 13,32 ⇒ +0,08%), como a XP às 21:51; `quote.session.previousClose` guarda o anterior real (13,42) para “Como foi o dia”. Horário observado nos prints (21:47 não, 21:51 sim), sem fonte oficial.
- [x] Etiqueta do último preço **não** segue o candle do mouse (print das 22:00: cursor no 16:25 de alta com a etiqueta vermelha); continua pela regra do tick zero (ticket 41).
- [x] Seção **Lista de ativos** (DataTable sem paginação): Ativo · Preço · Var. dia · Mínima · Máxima · Abertura · Fech. anterior · Vol. negociado (≈) · Ações negociadas · Data/hora, para BBDC3 e BBDC3F, a cada 2 s.
- [x] “Como foi o dia” ganhou Ações negociadas e Volume financeiro (estimado).
- [x] Eixo, etiquetas e cursor com 2 casas (antes 4, decisão antiga do ticket 17).

**Conferência com dados reais (10/11):** banco = MT5 = XP em abertura 13,48 · máx 13,63 · mín 13,18 · fch 13,31; ações 6.720.500 (= `session_volume` do MT5); negócios 8.151 (= “Qtd. Negociada 8.151K” da XP; ainda não exibido); financeiro estimado R$ 89,52 mi (XP 89,51M); candles 16:33, 16:56 e 17:31 idênticos aos do cabeçalho da XP. BBDC3F: 111.859 ações, ≈ R$ 1,49 mi (XP 1,49M), 6.753 negócios.

- [x] **Negócios do pregão** (“Qtd. Negociada” da XP): ponte `/rates` → `session: {deals, lastBarTime}` (`session_deals` do MT5; a soma do `tick_volume` das barras NÃO serve: 4.323 × 8.151); worker grava em `session_stats` (migration `CreateSessionStats1794700000000`, um registro por pregão, upsert); `quote.session.deals`; tela: “Negócios” na linha do Dia, coluna “Qtd. negociada” na Lista de ativos e linha no “Como foi o dia”. **Precisa reiniciar o `pnpm dev` uma vez** (a ponte Python não recarrega sozinha).
- [x] Vol do candle 18:05 (leilão) = 964.700 ações (MT5); a XP mostra ali “8,15K” = negócios do dia — não copiado.

- [x] **Etiqueta do último preço verde como a XP** (decisão do investidor, 10/11 23:1x): `tagTrend` = último candle fechou ≥ abertura ⇒ verde; substitui o tick zero do ticket 41 (a cor da XP alternou entre prints com os mesmos dados).

**Fora (ticket 39):** volume financeiro oficial e volume médio.

**Testes:** unit `estimateTurnover`, `shownBar`, `formatVolume`/`formatShares`/`formatTurnoverEstimate`; integração `GET /bars` (volume e financeiro com valores calculados à mão); E2E (duas linhas do cabeçalho, candle fixo após o mouse, Lista de ativos, resumo do dia).
