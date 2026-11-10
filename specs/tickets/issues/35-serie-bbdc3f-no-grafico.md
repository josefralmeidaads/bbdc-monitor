# 35: Série BBDC3F (fracionário) no gráfico do ativo

**What to build:** na tela do ativo, uma opção para ver o fracionário (BBDC3F) como série separada e opcional, sem misturar com o lote padrão (ADR-0006 §4). A API já aceita `symbol=BBDC3F` em `GET /api/v1/bars`.

**Blocked by:** 17

**Status:** done (10/11/2026, sessão 7)

- **Prioridade/estimativa:** P3 · 2 pts · **Épico:** [EPIC-03-market-data](../EPIC-03-market-data.md) · origem: code-review do ticket 17 (10/11/2026)

**CA:**
- [x] Alternância BBDC3 / BBDC3F (ou sobreposição opcional) com rótulo claro de qual mercado está na tela.
- [x] A posição e o resultado do dia continuam pelo ativo (BBDC3), nunca recalculados pelo preço do fracionário.
- [x] E2E + axe; sem overflow em 320 px.
**Testes:** E2E (troca de símbolo pede `symbol=BBDC3F`), contrato.

**Entrega (10/11/2026, sessão 7):**
- Tela do ativo: rádio **Mercado** (`BBDC3, lote padrão` / `BBDC3F, fracionário`) ao lado do tipo de gráfico (mesmo `ChipRadios` com setas do teclado); o mercado fica escrito ao lado do ticker e, no fracionário, a faixa “Fracionário — liquidez e último negócio podem diferir do lote padrão. Sua posição e o resultado do dia seguem pelo BBDC3 (lote padrão).” (ADR market-data-provenance §4). Consulta, incremento de 2 s, enquadramento do gráfico e tabela separados por símbolo.
- **Defeito corrigido na API:** `GET /bars?symbol=BBDC3F` devolvia `position` calculada com o preço do fracionário. Agora a linha da posição (40 C, resultado do dia, base) é **a mesma nas duas séries, sempre pelo preço do BBDC3** (`positionOf` em `apps/api/src/bars.ts`; pedido do investidor em 10/11: “BBDC3F precisa ter os mesmos indicadores do BBDC3”). O cabeçalho (último, variação, negócio) continua o da própria série. A linha do custo médio continua nas duas séries (é só um nível de preço, não um cálculo).
- Testes: integração (as duas séries dão R$ 2,00 = 40 × (13,47 − 13,42); pelo fracionário daria R$ 4,00), contrato (`packages/contracts/src/bars.test.ts`, caracterização), E2E (troca pede `symbol=BBDC3F`, rótulo, mesma linha da posição “40 C · R$ 5,20”, tabela do fracionário, volta ao lote) e axe/overflow em 320 px.
- `code-review` (Standards + Spec, 10/11): aplicados o rótulo completo do ADR, a frase da posição, o teste de contrato e o detector de `rounded`/`rounded-[…]`; ficaram como julgamento (sem mudança) o data clump `symbol`+`timeframe` e o `radius.test.ts` em `packages/ui` varrer também `apps/web`.
