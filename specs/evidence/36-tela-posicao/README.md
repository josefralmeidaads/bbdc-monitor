# Evidências — ticket 36 (tela Posição) e 37 (shadcn/ui + Radix, fase 1)

Capturas geradas pelo Playwright com os **dados sintéticos do E2E** (`e2e/tests/fixtures.ts`: `portfolioLikeXpPrint`, o cenário do print do app da corretora de 10/11/2026 14:27). Nenhum dado da conta: o print original do investidor não entra no repositório.

| Arquivo | O que mostra |
|---|---|
| `posicao-390-dark.png` / `-light.png` | Celular (390 px), página inteira: Conselheiro JFA → Total em Bolsa R$ 530,80, +R$ 22,40 (+4,41%), −R$ 6,00 (−1,12%), procedência MT5, Valor aplicado R$ 508,40 → Meus ativos (1), cartão BBDC3 com Detalhes e Ver no gráfico |
| `posicao-1440-dark.png` / `-light.png` | PC (1440 px): Conselheiro e resumo à esquerda, cartões à direita |

(Na captura de página inteira do celular, a barra inferior fixa aparece no meio da imagem; no aparelho ela fica no rodapé.)

## Comparação com o print do app da corretora (mesmo cenário)

| Item | Corretora | App | Observação |
|---|---|---|---|
| Total em Bolsa | R$ 530,80 | R$ 530,80 | 40 × 13,27 |
| Resultado total | ▲ R$ 22,40 (4,41%) | +R$ 22,40 (+4,41%) | sinal + ícone + palavra (DESIGN.md › regra do sinal) |
| Resultado do dia | ▼ R$ 6,00 (−1,18%) | −R$ 6,00 (−1,12%) | mesmo R$; % pela DR-07 (base 536,80 = 40 × fechamento anterior 13,42); a corretora divide pelo valor aplicado (508,40). Explicado no (i) |
| Valor aplicado | R$ 508,40 | R$ 508,40 | |
| Cartão | Quantidade, Preço médio 12,71, Preço atual, Posição, Resultado total | iguais | |
| Botões | Detalhes · **Negociar** | Detalhes · **Ver no gráfico** | o app nunca envia ordem (CLAUDE.md, ADR-0010) |
| Ordem | resumo → ativos | **Conselheiro** → resumo → ativos | pedido do investidor em 10/11/2026 |

## Testes (saída real, 10/11/2026)
`pnpm test` 261/261 · `pnpm test:integration` 51/51 · `pnpm test:e2e` 178 passaram + 2 pulados (`position.spec.ts`: 24 casos × 2 projetos, axe em 320/390/1440 px nos dois temas com o menu do Radix aberto) · typecheck 10/10 · lint 0 · build OK.
