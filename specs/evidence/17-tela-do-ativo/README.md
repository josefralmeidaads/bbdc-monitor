# Evidências — ticket 17 (tela do ativo)

Capturas geradas pelo Playwright com os **dados sintéticos do E2E** (`e2e/tests/fixtures.ts`: `barsToday`, carteira do seed) — nenhum dado da conta.

| Arquivo | O que mostra |
|---|---|
| `2026-11-10-ativo-1280-dark.png` / `-light.png` | Desktop: cabeçalho com procedência (“negócio 10:19:42 · há 18 s · atrasado”), etiquetas com ponta, linha da posição “40 C · R$ 5,20”, legenda e tabela abertas |
| `2026-11-10-ativo-412-dark.png` / `-light.png` | Celular (Pixel 7): mesma tela, sem rolagem horizontal |

## Medições (saída real, 10/11/2026)

**Hover do gráfico** — 1.900 barras de 1 min, 303 movimentos do mouse, Chrome via Playwright + CDP `Performance.getMetrics` + `PerformanceObserver` de long tasks:

| | antes | depois |
|---|---|---|
| tempo total | 33,8 s | 5,0 s |
| JavaScript | 20,4 s | 0,45 s |
| tarefas longas (> 50 ms) | 116 | 0 |
| nós no DOM | 40.714 | 830 |

**Atraso do MT5 na tela** — script local comparando a ponte (`/tick`, `/rates`) com `GET /bars` a cada 1 s no pregão: ponte e M1 da ponte sempre iguais (3–9 ms por consulta); API ~2 s atrás da ponte com o worker a 2 s (antes: até ~60 s na tela, barras e busca a 30 s).

**Auditoria** — `impeccable detect` 0 achados (código e página); axe 0 violações com legenda e tabela abertas (escuro, claro, 320 px); toque vertical sobre o gráfico rola a página (Pixel 7 emulado, toque CDP; iPhone real não testado).
