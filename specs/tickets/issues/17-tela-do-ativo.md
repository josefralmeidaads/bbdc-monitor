# 17: Tela do ativo

**What to build:** gráfico de preço do BBDC3 no modelo do Home Broker (candle/linha/área/barras, tempos 1 min–diário) com custo médio, linha da posição do dia, fonte e idade do dado; tabela alternativa acessível. *(Original: Recharts e períodos 1D–6M; substituído pelo [ADR-0011](../../adr/0011-price-chart-mt5-bars.md) em 10/11/2026. Faixas do plano ficam para o ticket 14; a série BBDC3F separada virou o ticket 35.)*

**Blocked by:** — (faixas do plano entram quando o 14 existir; fechamento oficial quando o 10 existir)

**Status:** done (10/11/2026 — ADR-0011)

- **Alias:** M-09 · **Prioridade/estimativa:** P1 · 5 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md)

**CA:**
- [x] ~~1D sem intraday no plano gratuito ⇒ aviso explícito~~ — superado: intradiário vem das barras M1 do MT5 (ADR-0011); sem barras ⇒ estado vazio explicado, nada interpolado (E2E).
- [x] Sem overflow em 320 px; foco e leitura por teclado/leitor de tela (E2E 320/1280 + axe com legenda e tabela abertas: 0 violações).
- [x] Preço do cabeçalho com fonte, horário do negócio, idade e qualidade (`GET /bars` → `quote.lastTrade`, regra da spec 040); nunca “ao vivo”.
- [ ] Faixas do plano no gráfico → **ticket 14** (dependência). · [ ] Série BBDC3F separada e opcional → **ticket 35**.
**Testes:** E2E por viewport + axe.

## Comments
- **10/11/2026 — pedido do investidor (escopo adicional):** gráfico de **candles + volume** no estilo do **app XP atual** (layout mais recente, não o antigo), usando como referência o print do MT5 que ele enviou (BBDC3F, H1, 21/10–09/11: candles, grade, eixo de preço à direita, linha do último preço com etiqueta, histograma de volume embaixo). Notas para quem pegar:
  - Pedir ao investidor **1 print do gráfico no app XP atual** antes do design (`ui-ux-pro-max` + `impeccable`); só imitar o *formato* (candles, períodos, linha do último preço), nunca marca, logo ou cores da XP.
  - Intradiário (1D/H1) pode vir das **barras do MT5** (`mt5.copy_rates_range`, só leitura, novo `GET /rates` na ponte — ADR-0010), já que a brapi gratuita não tem intraday; fechamento diário continua do COTAHIST (10). Mostrar fonte e atraso; nada de “ao vivo”.
  - Recharts não tem candle nativo: avaliar candle com `Bar` customizado ou uma lib leve (aprovar pacote antes de instalar).
  - Sobrepor custo médio R$ 12,71 e as faixas do plano (14) — é o que diferencia do home broker.
- 10/11/2026 ~10h50 — **decisões do investidor (seleção) ⇒ [ADR-0011](../../adr/0011-price-chart-mt5-bars.md):** barras do MT5 gravadas pelo worker (tabela `quote_bars`); `lightweight-charts@5.2.1` (instalação aprovada); tipos **candle (padrão), linha, área, barras OHLC**; público leigo→trader com **candle + legenda que ensina** (sem botão de modo). Referência visual: captura do Home Broker XP no PC às 10:45 (descrita no ADR-0011; imagem não versionada por conter dados da conta). Fatiado em:
  - **17a** ponte `GET /rates` (TDD Python, `test_bridge.py`).
  - **17b** worker grava M1 em `quote_bars` (migration + integração).
  - **17c** API `GET /api/v1/bars` com agregação 1m/5m/15m/1h/1D (contrato Zod + integração).
  - **17d** tela do ativo: gráfico (tipos, tempos, OHLCV, último preço, custo médio, volume, legenda, tabela alternativa) + E2E 320–1920 + axe.
  - **17e** `impeccable` (critique/audit/polish/adapt/clarify) + `ui-ux-pro-max` sobre a tela pronta.
- 10/11/2026 ~11h40 — **17a–17d feitos** (TDD): ponte `GET /rates` (21/21), `aggregateBars` no domínio, tabela `quote_bars` + `BarCollector` (7 dias de carga, 30 s no pregão), `GET /api/v1/bars` com `quote { last, previousClose, changePct }` (28/28 integração), tela no estilo do Home Broker (candle 1 min padrão, pregões emendados, ~180 candles visíveis, tipos candle/linha/área/barras, OHLCV no topo, botão Custo médio, legenda e tabela recolhidas; E2E 115 + 1, axe limpo em 320/1280). Ao vivo 10/11 11:14: “BBDC3 13,46 ▲0,30%” = XP. Paleta estilo XP + tema Automático aplicados (ADR-0009). **Falta:** marca JFA, conferência visual da paleta, 17e (impeccable + ui-ux-pro-max) e code-review — ver RETOMADA §2.
- 10/11/2026 11h25 — investidor: hover “meio lagado” comparado ao Home Broker; pediu hover leve/suave, ajustes finos (mais prints virão) e o design system da XP no JFA com shadcn/Radix + Lucide/Phosphor. Diagnóstico e plano em RETOMADA §2 A0/A1.
- **10/11/2026 tarde (sessão 4) — A0 + 17e, fechamento.** Investidor pediu o gráfico “igual ao Home Broker” por prints; ver [evidências](../../evidence/17-tela-do-ativo/README.md).
  - **Hover (A0):** medido com 1.900 barras × 303 movimentos no Chrome: 33,8 s → 5,0 s; JS 20,4 s → 0,45 s; tarefas longas 116 → 0; DOM 40.714 → 830 nós.
  - **Como a XP:** eixo e cursor com 4 casas (**revisto no ticket 42: 2 casas**, como o Home Broker de 10/11/2026); etiquetas com ponta desenhadas por primitiva no eixo (cursor cinza, último preço na cor do último candle, posição verde-escura com letras verdes); linha da posição no fechamento anterior com chip “40 C | −R$ x,xx” (ícone de carteira) (DR-07 no servidor, `computeDayResult`), **sem o “×” de zerar** (o app nunca negocia); valor positivo sem “+”, como a XP (decisão do investidor; o resumo acessível mantém o sinal).
  - **Atualização:** worker grava barras a cada 2 s; tela pede só o incremento (`GET /bars?since=`) a cada 2 s e redesenha só a ponta (`series.update`); busca velha cancelada (`AbortSignal`); histórico inteiro a cada 5 min (ADR-0010).
  - **Tabela:** `DataTable` (`packages/ui`) com ordenação por coluna (`compareDecimal`, sem float), paginação 20/50/100, badges com ícone Lucide.
  - **17e:** `impeccable` audit 15/20 (detector 0 achados no código e na página); `code-review` Standards + Spec aplicado (legenda sem glifos e com o texto certo da linha verde, comentários de ritmo, `theme-color` do token, procedência no cabeçalho, `marketOf`/`assetOf`/`saoPauloDate`/`percentChange` no domínio, contrato sem regex repetida).
  - Testes (saída real 10/11 ~13h15): unit 232 · integração 33 · E2E 130 + 2 pulados · typecheck · lint.
  - **Pendências registradas:** PRODUCT.md/DESIGN.md desatualizados frente às decisões (paleta XP, logo, tema Automático) — aguardando aprovação para `/impeccable document`; faixas do plano (14); BBDC3F (35).
