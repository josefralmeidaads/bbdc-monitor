# Evidência — ticket 06 (carteira inicial ponta a ponta)

- **Data:** 09/11/2026 · **Ambiente:** Windows 10, Node 22.13.0, pnpm 9.12.0, Google Chrome (Playwright `channel: "chrome"`), PostgreSQL 17 em Docker (porta 5434).
- **Capturas:** dados **sintéticos** das fixtures validadas pelo Zod (`e2e/tests/fixtures.ts`), servidos por `page.route` (`mockPortfolio`); nenhum dado da conta XP, token ou cookie.
- Saídas completas dos comandos do ticket: *Comments* do [ticket 06](../../tickets/issues/06-carteira-inicial-ponta-a-ponta-com-cotacao-fake.md).

## Capturas (recapturadas em 09/11/2026, já com idade da cotação e selo Manual)
| Captura | Estado |
|---|---|
| home-manual-390-dark.png | Cotação manual 13,42 (16:39) ⇒ R$ 536,80 · +R$ 28,40 (+5,59%), selo **Manual**, “informado por você … há 1 min”; plano “ainda não avaliado” |
| home-manual-320-light.png | O mesmo a 320 px, tema claro: sem rolagem horizontal |
| home-manual-1280-dark.png | O mesmo no desktop (sidebar) |
| home-fake-390-light.png | Cotação de teste 13,28 ⇒ R$ 531,20 · +R$ 22,80 (+4,48%), selo **Fonte de teste** e idade “há 7 h” |
| home-fake-1280-light.png | O mesmo no desktop, tema claro |
| home-sem-cotacao-320-dark.png | Sem cotação ⇒ tarja preta “Dados insuficientes”, posição e P&L “—”; caixa R$ 486,56 inalterado |
| home-sem-cotacao-390-light.png | O mesmo a 390 px, tema claro |
| home-sem-cotacao-1280-dark.png | O mesmo no desktop |

Nas capturas de celular a barra de navegação inferior (fixa) aparece no meio da imagem porque a captura é de página inteira (`fullPage`); na tela real ela fica presa ao rodapé e o conteúdo tem folga para ela.

Geradas por uma spec Playwright temporária (removida após o uso), projeto `desktop` com `setViewportSize` na largura do nome e `setStoredTheme`. Cada captura também afirmou `scrollWidth − clientWidth = 0` (sem overflow horizontal):
```text
$ cd e2e && npx playwright test zz-capture-06 --project=desktop
  5 passed (8.7s)   # manual ×3 e fake ×2 (sem cotação falhou só pelo texto de espera, corrigido)
  3 passed (2.3s)   # sem cotação ×3
```

## Conferência com a XP (dados reais, só números da carteira)
| Captura XP | Preço | Posição | Resultado total | Teste |
|---|---|---|---|---|
| 09/11/2026 16:39 | R$ 13,42 | R$ 536,80 | R$ 28,40 (5,59%) | domínio + integração |
| 09/11/2026 16:51 | R$ 13,43 | R$ 537,20 | R$ 28,80 (5,66%) | domínio |

Em ambas a XP mostra quantidade 40, preço médio R$ 12,71 e valor aplicado R$ 508,40, iguais ao seed. Banco de dev depois de `pnpm db:seed` (“0 lançamento(s) inserido(s), 4 já existia(m)”) e `pnpm quote:manual 13,43 "09/11/2026 16:51"`: `GET /api/v1/portfolio` ⇒ `marketValue "537.20"`, `grossPnl "28.80"`, `grossPnlPct "5.66"`, `unappliedBalance "486.56"`.

## Testes
`pnpm test` 108/108 · `pnpm test:integration` 16/16 (09/11/2026, após a recaptura) · `pnpm test:e2e` 91 + 1 pulado (sessão 1 do ticket).
