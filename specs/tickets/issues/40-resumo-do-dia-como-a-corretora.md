# 40: Cabeçalho e “Resumo do dia” do gráfico como o app da corretora

**What to build:** o cabeçalho do gráfico mostrava Abr/Máx/Mín/Fch do **último candle de 1 min** (no fim do pregão, o leilão das 18:05: tudo 13,31). O app da corretora mostra o **dia**. Corrigir para o dia, na ordem da corretora, e mostrar um “Resumo do dia” abaixo do gráfico. Pedido do investidor em 10/11/2026 (prints do app XP das 19:06 + MT5).

**Blocked by:** —

**Status:** done (10/11/2026, sessão 10)

- **Prioridade/estimativa:** P1 · 2 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md) · origem: prints do investidor (app XP, Home Broker e MT5)

**CA:**
- [x] `GET /bars` → `quote.session = { date, open, high, low, close }` do **pregão inteiro** da própria série (mesma agregação 1D do gráfico), também nas consultas incrementais (`since`).
- [x] Cabeçalho sem cursor: `Dia dd/mm · Fech. ant. · Abr · Máx · Mín · Fch` (“Fch” só com o pregão encerrado — qualidade `ULTIMO_FECHAMENTO`; antes, “Atual”). Com o cursor num candle: aquele candle com volume, como no Home Broker.
- [x] “Resumo do dia” (`StatList` do DS) na ordem da corretora: Fechamento anterior · Abertura · Máxima do dia · Mínima do dia · Fechamento (ou Preço atual).
- [x] **Fechamento anterior do BBDC3F = o do lote padrão** (preço de referência da B3): a corretora e o MT5 calculam a variação do fracionário contra ele (BBDC3F 13,19 ⇒ −1,71% e 13,20 ⇒ −1,64%, ambos contra 13,42). Antes o app usava o último negócio do fracionário (13,38 ⇒ −1,42%).
- [x] Conferido com o banco real de 10/11: BBDC3 13,42 · 13,48 · 13,63 · 13,18 · 13,31 (= app XP); BBDC3F abertura 13,52, máx 13,63, mín 13,18 (= lista do Home Broker).
- [ ] Volume do dia, quantidade negociada e volume médio: **fora** até o ticket 39 (histórico diário do MT5); as barras M1 gravadas têm lacunas e nenhum volume é estimado.
**Testes:** integração `GET /bars` (resumo com `since`, caso do print das 19:06, BBDC3F contra o lote padrão); E2E da tela do ativo (ordem e valores do cabeçalho e do resumo, “Fch” só com o pregão encerrado).
