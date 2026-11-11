# 41: Cor da etiqueta do último preço e do doji como o Home Broker

**What to build:** a etiqueta e a linha do último preço ficavam verdes depois do leilão das 18:05 (doji a 13,31 contava como alta), enquanto o Home Broker mostrava vermelho; os dojis eram desenhados verdes, e a corretora os desenha em traço neutro. Comparação pelos prints do investidor de 10/11/2026 (XP 15:13 e após 18h).

**Blocked by:** —

**Status:** done (10/11/2026, sessão 10)

- **Prioridade/estimativa:** P2 · 1 pt · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md) · origem: prints do investidor

**CA:**
- [x] Regra do **tick zero** (`trendAt` em `apps/web/src/pages/asset/candle-trend.ts`): corpo decide; doji compara com o fechamento anterior; no mesmo preço, herda a última direção que mudou; sem mudança, “estável” (cinza). Decimais como texto (DR-01).
- [x] Doji (abertura = fechamento) desenhado em `--ink-2` no candle, nas barras OHLC e no volume; redesenha ao trocar o tema.
- [x] Conferido com os candles reais de 10/11 (14:45–18:05): etiqueta e linha vermelhas em 13,31, como a corretora.
**Testes:** unitário `candle-trend.test.ts` (7 casos, incluindo os dados reais de 17:54/18:05).

**Revisto no ticket 42 (10/11/2026, 23:1x):** a XP passou a mostrar a etiqueta 13,31 **verde** com os mesmos dados; o investidor decidiu “igual à XP” ⇒ etiqueta pela regra `tagTrend` (fechou ≥ abertura ⇒ verde). O doji continua desenhado neutro.

## Comments
- 11/11/2026 (ticket 43): a regra `tagTrend` (commit `b9aea19`) foi **substituída** por decisão do investidor: caixa verde-escura fixa + seta/linha pela regra do tick zero (`trendAt`, restaurada com os testes originais). Ver ticket 43.
