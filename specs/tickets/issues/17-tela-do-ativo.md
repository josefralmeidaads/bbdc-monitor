# 17: Tela do ativo

**What to build:** gráfico 1D/1S/1M/3M/6M (Recharts lazy) com faixas do plano, custo e fonte/atraso; tabela alternativa acessível; BBDC3F em série separada e opcional.

**Blocked by:** 10, 14

**Status:** ready-for-agent

- **Alias:** M-09 · **Prioridade/estimativa:** P1 · 5 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md)

**CA:**
- [ ] 1D sem intraday no plano gratuito ⇒ aviso explícito, sem interpolar.
- [ ] Sem overflow em 320 px; foco e leitura por teclado/leitor de tela.
**Testes:** E2E por viewport + axe.

## Comments
- **10/11/2026 — pedido do investidor (escopo adicional):** gráfico de **candles + volume** no estilo do **app XP atual** (layout mais recente, não o antigo), usando como referência o print do MT5 que ele enviou (BBDC3F, H1, 21/10–09/11: candles, grade, eixo de preço à direita, linha do último preço com etiqueta, histograma de volume embaixo). Notas para quem pegar:
  - Pedir ao investidor **1 print do gráfico no app XP atual** antes do design (`ui-ux-pro-max` + `impeccable`); só imitar o *formato* (candles, períodos, linha do último preço), nunca marca, logo ou cores da XP.
  - Intradiário (1D/H1) pode vir das **barras do MT5** (`mt5.copy_rates_range`, só leitura, novo `GET /rates` na ponte — ADR-0010), já que a brapi gratuita não tem intraday; fechamento diário continua do COTAHIST (10). Mostrar fonte e atraso; nada de “ao vivo”.
  - Recharts não tem candle nativo: avaliar candle com `Bar` customizado ou uma lib leve (aprovar pacote antes de instalar).
  - Sobrepor custo médio R$ 12,71 e as faixas do plano (14) — é o que diferencia do home broker.
