# ADR-0004 — Web Push padrão com VAPID

- **Status:** Proposto (homologação manual em dispositivos pendente — A-07).
- **Data:** 09/11/2026

## Contexto
O investidor quer ser avisado de eventos materiais com o app fechado, sem SaaS pago.

## Evidências
- iOS/iPadOS 16.4+ suportam Web Push **apenas para web apps adicionados à Tela de Início**, com permissão pedida por gesto do usuário; notificações integram com Foco ([WebKit, 2023](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)).
- WebKit exige que todo push exiba notificação (sem push silencioso) e oferece “Declarative Web Push” em versões recentes ([WebKit](https://webkit.org/?p=16535)).
- Relatos de 2023 indicam ausência de opção de som para web apps no iOS ([WebKit bug 254969](https://bugs.webkit.org/show_bug.cgi?id=254969)). Estado atual **não confirmado**; tratar som customizado como não suportado.
- Chrome/Edge/Firefox desktop e Chrome Android suportam Push API + Service Worker.

## Decisão
- Biblioteca Node `web-push` com chaves VAPID (pública exposta ao cliente via API; **privada só no servidor**, nunca `VITE_*`).
- Fluxo: avaliação de regra → `alert_events` + `notification_outbox` (mesma transação) → worker de entrega fora da transação → `notification_deliveries` (status, código HTTP, tentativas).
- 404/410 → desativar subscription. 429/5xx → retry com backoff exponencial + jitter (máx. 5). `TTL` padrão 6 h; `urgency: normal`; `topic` = chave de dedup para colapsar substituições.
- Conteúdo na tela bloqueada **genérico por padrão** (“BBDC Monitor: há um alerta para revisar”); detalhe só no app autenticado. Preferência opcional para mostrar detalhes.
- Horário silencioso e limite de frequência (padrão: máx. 3 pushes/dia, exceto risco escalonado).
- **Som:** apenas com app aberto, opt-in após gesto do usuário, com alternativa visual e `aria-live`. Nunca prometer som customizado em background, especialmente no iOS.
- Entrega e horário **não são garantidos**; o histórico de alertas no app é a fonte de verdade.

## Consequências
Playwright não comprova entrega real pelo SO; checklist manual em iPhone (PWA instalado) e Chrome desktop (Android quando disponível).
