# ADR-0003 — Transporte de dados ao cliente: fetch + TanStack Query no MVP

- **Status:** Proposto (validar com benchmark R-04).
- **Data:** 09/11/2026

## Contexto
A fonte gratuita atualiza a cada ~30 min (brapi Gratuito) e o plano do investidor é de revisão diária/semanal. O cliente lê **nossa API**, não o provedor; logo, o polling do cliente não consome cota do provedor.

## Opções
| Opção | Prós | Contras |
|---|---|---|
| **fetch + TanStack Query** (`refetchInterval` 60 s só com aba visível; `refetchOnWindowFocus`) | Simples, cacheável, funciona offline com SW, HTTP/2, fácil de testar | Até 60 s extras de defasagem visual (irrelevante diante de 30 min de atraso da fonte) |
| **SSE** (`GET /api/v1/events`) | Unidirecional, reconexão nativa (`Last-Event-ID`), bom para “novo alerta”/“nova cotação” | Conexão aberta; proxies/iOS em background encerram; exige heartbeat |
| **WebSocket** | Bidirecional, baixa latência | Complexidade (auth, reconexão, escala) sem ganho: não há necessidade bidirecional nem dado de baixa latência |

## Decisão
- **MVP:** fetch + TanStack Query. `staleTime` = 30 s; `refetchInterval` = 60 s com mercado aberto e aba visível; 15 min com mercado fechado; pausa em background.
- **Fase 4 (opcional):** SSE apenas para eventos do servidor (`quote.updated`, `alert.created`), se o benchmark mostrar ganho de UX; o fetch continua como fonte de verdade e fallback.
- **WebSocket: rejeitado** até haver necessidade bidirecional comprovada.
- Push em background usa Web Push (ADR-0004), independente de SSE/WebSocket.

## Benchmark exigido (R-04)
Mesmo conjunto de snapshots sintéticos reproduzidos a 1 evento/min por 2 h: p50/p95 de entrega, bytes transferidos, memória e CPU do cliente, reconexão após queda de rede, comportamento com aba em background, iOS PWA instalado, complexidade (LOC + testes). Relatório em `specs/evidence/`.

## Consequência
“Atualização rápida” é visual. A idade real da cotação sempre aparece (ADR-0006).
