# 12: Reconciliação de saldo e orçamento

**What to build:** editar saldo não aplicado/orçamento informando motivo; histórico preservado.

**Blocked by:** 11

**Status:** ready-for-agent

- **Alias:** P-06 · **Prioridade/estimativa:** P1 · 2 pts · **Épico:** [EPIC-02-portfolio](../EPIC-02-portfolio.md)

**CA:**
- [ ] Sem motivo ⇒ bloqueado.
- [ ] Entrada no `cash_ledger` + audit.

## Comments
- 10/11/2026 07h55: app XP mostra **“Total investido + Conta investimento” R$ 1.024,04** (“Rentabilidade R$ 1,64 · 0,16% · 161,41% do CDI”). App: 536,80 + 486,56 = **R$ 1.023,36** ⇒ diferença **+R$ 0,68** (hipótese: rendimento da conta investimento; não confirmado). Nenhum lançamento feito: aguarda print do saldo da conta e decisão do investidor.
- 10/11/2026 08h00: print “Saldo conta investimento nacional” **R$ 486,56** = app ⇒ caixa confirmado. Os +R$ 0,68 estão no lado investido (1.024,04 − 486,56 = 537,48 × posição 536,80). Hipótese a confirmar: provento provisionado (JCP mensal do Bradesco). A “Rentabilidade” da XP mudou de +R$ 1,64 (+0,16%) para −R$ 5,16 (−0,52%) entre 07h55 e 08h00 com o mesmo total ⇒ não usar como referência.
- 10/11/2026 08h26: **Home Broker web da XP** (hb.xpi.com.br, foto da tela) mostra “Total investido + saldo” **R$ 1.023,36** = app (536,80 + 486,56) e “Disponível para negociar” R$ 486,56 ⇒ os +R$ 0,68 existem só no total do app do celular; nada a lançar.
