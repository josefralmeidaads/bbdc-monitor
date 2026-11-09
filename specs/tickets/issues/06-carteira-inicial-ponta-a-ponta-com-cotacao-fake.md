# 06: Carteira inicial ponta a ponta com cotação fake

**What to build:** a Visão geral mostra 40 BBDC3, custo R$ 508,40, custo médio R$ 12,71, saldo R$ 486,56 (R$ 491,60 − reconciliação R$ 5,04, DR-02), valor da posição e P&L bruto calculados a partir de uma cotação do `FakeProvider`, com selo “Fonte de teste”.

**Blocked by:** 04, 05

**Status:** done

- **Alias:** P-01 · **Prioridade/estimativa:** P0 · 5 pts · **Épico:** [EPIC-02-portfolio](../EPIC-02-portfolio.md)

**Áreas:** domínio (portfolio math), migrations (transactions, cash_ledger, quote_snapshots), seed, `GET /portfolio`, tela Visão geral.
**CA:**
- [x] 13,10 ⇒ R$ 524,00 / R$ 15,60 / +3,07%; 13,03 ⇒ R$ 521,20 / R$ 12,80 / +2,52%; 13,28 ⇒ R$ 531,20 / R$ 22,80 / +4,48%.
- [x] Sem cotação ⇒ “DADOS_INSUFICIENTES” e P&L “—”.
- [x] O valor R$ 12,65 não aparece em lugar nenhum.
- [x] Lucro não realizado visualmente separado do caixa; 320 px sem overflow.
**Testes (TDD):** domínio com a tabela DR-19 (literais); integração `GET /portfolio`; E2E da Visão geral.

## Comments
- 09/11/2026 (sessão 1, branch `ticket/06-carteira`, commit WIP): **código pronto e verde; faltam só docs e fechamento** (ver `specs/handoffs/RETOMADA.md` §2).
  - **Decisões do investidor (seleção):** data da compra **06/11/2026**; seed = saldo inicial R$ 491,60 **+ `CASH_RECONCILIATION` −R$ 5,04** ⇒ a tela mostra **R$ 486,56** (substitui o “saldo R$ 491,60” do texto acima, conforme DR-02); com cotação o plano mostra **“Plano ainda não avaliado”** (sem rótulo) até o ticket 14, sem cotação ⇒ `DADOS_INSUFICIENTES` + tarja preta; **cotação manual agora** (`pnpm quote:manual`, fonte MANUAL, ADR-0005); caso **13,42 ⇒ 536,80 / 28,40 / 5,59%** (captura XP 09/11/2026 16:39) virou literal de teste; **depois do 06: brapi já** (ticket 09 puxando o mínimo de 07/08).
  - **Entregue:** `packages/domain` (`computePortfolio`, `parseManualQuote`, porta `MarketDataProvider`, decimal.js 10.6.0), `packages/testing` (`FakeProvider`), migration `CreatePortfolioLedgers` (transactions, cash_ledger, quote_snapshots), `pnpm db:seed` idempotente, `GET /api/v1/portfolio` (contrato Zod com `quoteAgeSeconds` e `isRealtimeVerified: false`), Início com plano/posição/caixa em seções separadas, selo da fonte e idade, `pnpm quote:fake` e `pnpm quote:manual`.
  - **TDD:** domínio vermelho→verde (DR-19, caixa, manual); 3 testes escritos após o código provados por mutação deliberada; integração e E2E vistos vermelhos antes. O E2E pegou um bug real (`$$` virando `$` no “+R$”).
  - **Saídas reais:** `pnpm test` 107/107 · `test:integration` 16/16 · `test:e2e` 91 + 1 pulado · typecheck 10/10 · lint 0 · build ok (JS 402,5 kB / 125,4 kB gzip) · audit 0. API real em dev: R$ 531,20 / +R$ 22,80 / +4,48% / caixa R$ 486,56.
  - **code-review (Standards + Spec):** aplicados — proveniência no contrato (`quoteAgeSeconds`, `isRealtimeVerified`), nomes do glossário (`Transaction`, `DecimalString` em decimal.ts), enums do banco vindos do domínio, `signOf` único, `PLAN_SYMBOL` em contracts, `percent` ≠ `money`, `toFixed2` único, `figures.tsx`, teste de múltiplas posições, fixtures E2E validadas pelo Zod. **Adiados com motivo:** `dataQuality` e delta sem cor quando desatualizado ⇒ ticket 07 (precisa do calendário B3); nome da tela “Início” (vem do 05); Middle Man da fachada do banco (padrão existente).
- 09/11/2026 (sessão 2, fechamento): docs fechados — exemplo real de `GET /portfolio` na spec 050 (com campos planejados listados à parte), GLOSSARY (`Portfolio`, `CashPosition`, tipos do livro de caixa, cotação manual, `mark.price` = `latestEligiblePrice`), README/CLAUDE.md com `db:seed` e `quote:*`, matriz RF-01 ⇒ [evidência](../../evidence/06-carteira/README.md) com 8 capturas refeitas (manual, fake, sem cotação; 320/390/1280; dark/light; overflow 0 afirmado em cada uma).
  - **“Atualize o seed” (investidor, captura XP 16:51):** seed conferido e **não precisou mudar** (40 BBDC3, R$ 12,71, R$ 508,40 iguais à XP; seed só tem lançamentos). Rodado `pnpm db:seed` ⇒ “0 inserido(s), 4 já existia(m)”; cotação nova registrada com `pnpm quote:manual 13,43 "09/11/2026 16:51"` ⇒ R$ 537,20 / +R$ 28,80 / +5,66% (literal novo no teste de domínio).
  - **Saídas reais:** `pnpm test` 108/108 · `pnpm test:integration` 16/16. E2E não rodado de novo (só docs e um teste de domínio mudaram; última execução 91 + 1 pulado).
  - **Pendência local:** uma API sem recarga da sessão 1 (PID 18848/26720, iniciada 16:38) segue presa na porta 3333 servindo o contrato antigo (sem `quoteAgeSeconds`); encerrar com o investidor antes de `pnpm dev`.
