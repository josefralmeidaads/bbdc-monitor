# Evidência — ticket 01 (wireframes + protótipo estático)

- **Data:** 09/11/2026 · **Artefato:** [`prototype/index.html`](../../../prototype/index.html) (abrir direto no navegador; dados sintéticos; seletor de cenário no topo).
- **Skills usadas:** `ui-ux-pro-max` (tipografia/paleta base), `impeccable` 4.8.0 (launcher autorizado só para este ticket; `context`, `concept-seed`, `surface-brief`, `detect`). Telemetria do impeccable **não enviada** (`IMPECCABLE_NO_TELEMETRY=1`).
- **Direção visual:** “Bula”, escolhida pelo investidor (sorteio seed:9fcfbc33329c9bb7). Contrato em `.impeccable/surfaces/prototype-index-html.md` (fica só no desenvolvimento).
- **Sistema documentado:** [`DESIGN.md`](../../../DESIGN.md) + `.impeccable/design.json`.

## Verificações executadas (com resultado real)
| Verificação | Método | Resultado |
|---|---|---|
| Sem rolagem horizontal | Chrome headless dentro de iframe com largura exata, `scrollWidth ≤ innerWidth` | 120/120 ok (10 larguras × 6 telas × 2 cenários); após o ajuste de layout, 42/42 ok (7 larguras × 6 telas) |
| Detector mecânico do impeccable | `impeccable detect --json prototype/index.html` | `[]` (após corrigir hierarquia tipográfica, raio inline e registrar o type ramp) |
| Contraste WCAG dos tokens | Cálculo de luminância relativa (script Python) | Todos os pares de texto ≥ 4,5:1 nos dois temas após escurecer `ink-3` claro para `#5f6673` |
| Revisão final (roteiro degraded do impeccable) | Inline, sem subagente instalado | `fix` (1 achado: ordem no celular) → corrigido → verdict `ship` no escopo do achado |

**Não executado:** axe-core, leitor de tela real (NVDA/VoiceOver) e teste em iPhone físico; ficam para os tickets 05/26 e a homologação manual.

## Capturas
| Arquivo | Tela | Largura | Cenário | Tema |
|---|---|---|---|---|
| inicio-320-indisponivel.png | Início | 320 | indisponível | escuro |
| inicio-360-fechamento.png | Início | 360 | fechamento oficial | escuro |
| inicio-390-risco.png | Início | 390 | revisar risco (tarja vermelha) | escuro |
| inicio-768-light.png | Início | 768 | atrasado | claro |
| inicio-1024-offline.png | Início | 1024 | offline | escuro |
| inicio-390-carregando.png | Início | 390 | carregando (skeleton, `aria-busy`) | escuro |
| inicio-390-erro.png | Início | 390 | erro do servidor (HTTP 503) | escuro |
| inicio-1280-compra.png | Início | 1280 | avaliar compra (tarja âmbar) | escuro |
| inicio-1920-desatualizado.png | Início | 1920 | dados insuficientes (tarja preta) | escuro |
| ativo-390-atrasado.png / ativo-1440-fechamento.png | Ativo | 390 / 1440 | atrasado / fechamento | escuro |
| plano-390-compra.png / plano-1920-risco.png | Plano e alertas | 390 / 1920 | compra / risco | escuro |
| noticias-360.png | Notícias (títulos reais CVM) | 360 | — | escuro |
| historico-360.png | Histórico (reconciliação −R$ 5,04) | 360 | — | escuro |
| config-390-claro.png | Configurações | 390 | — | claro |
| motivo-390-compra.png | Diálogo “Entender motivo” | 390 | compra | escuro |
| transparencia-1280-atrasado.png | Diálogo “Transparência da cotação” | 1280 | atrasado | escuro |
| editar-plano-390.png | Diálogo de confirmação de nova versão do plano | 390 | — | escuro |

Capturas de revisão do impeccable: `.impeccable/review/desktop.png` (1440) e `.impeccable/review/mobile.png` (390).
