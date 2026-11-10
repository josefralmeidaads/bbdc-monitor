# 08: Calendário B3 e status do mercado

**What to build:** a UI mostra “Aberto / Call de fechamento / Fechado / Sem pregão” a partir de uma configuração versionada de grade e feriados.

**Blocked by:** 02, 07

**Status:** ready-for-agent

- **Alias:** M-04 · **Prioridade/estimativa:** P0 · 3 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md)

**CA:**
- [ ] Grade 10h–17h55 + call até 18h vigente de 03/11/2026 a 14/03/2027; a outra grade testada.
- [ ] Feriados de 2026–2027 carregados de arquivo com fonte citada.
**Testes:** domínio com datas-limite (transição de grade, feriado, fim de semana).

## Comments
- 09/11/2026 (ticket 09): mínimo entregue — `B3_CALENDAR` em `packages/domain/src/b3-calendar.ts` (feriados 2026 com texto literal da página oficial lida em 09/11/2026; Cinzas 18/02 às 13h) e `marketClock` (5 status, data de São Paulo) com 31 testes. **2027 não publicado pela B3** ⇒ datas de 2027 ficam “não configuradas” e o worker para e avisa (decisão do investidor). **Falta aqui:** status na UI, grade anterior (horário de verão dos EUA) e 2027 quando publicado.
- 10/11/2026 (sessão 9): **decisão do investidor** — polling da carteira (e das barras) 2 s no pregão e **60 s fora dele**, usando o status do mercado deste ticket (`usePortfolio` em `apps/web/src/pages/portfolio.tsx`).
