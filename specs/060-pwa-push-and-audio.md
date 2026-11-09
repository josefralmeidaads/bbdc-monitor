# 060 — PWA, push e áudio

- **ADR:** [0004](adr/0004-web-push-vapid.md)

## PWA
- `vite-plugin-pwa` (Workbox), `display: standalone`, `lang: pt-BR`, ícones originais 192/512 + maskable + `apple-touch-icon`.
- Estratégias: shell `precache`; `GET /api/v1/quotes|portfolio` `NetworkFirst` (timeout 4 s) com cache datado; nada autenticado em cache compartilhado.
- Atualização segura do SW: `registerType: 'prompt'` e banner “Nova versão disponível — Atualizar”; nunca recarregar no meio de um formulário.
- Offline: banner persistente “Offline — exibindo dado de dd/MM/yyyy HH:mm”.
- HTTPS obrigatório fora do localhost.

## Matriz de compatibilidade (a homologar manualmente — A-07)
| Plataforma | Push com app fechado | Pré-requisito | Som customizado em background |
|---|---|---|---|
| iOS/iPadOS 16.4+ | Sim, quando o sistema permitir | PWA na Tela de Início + permissão por gesto | **Não** (tratar como não suportado) |
| Android Chrome | Sim | Permissão | Não (som do sistema/canal) |
| Chrome/Edge desktop | Sim, com navegador em execução | Permissão | Não |
| Firefox desktop | Sim, com navegador em execução | Permissão | Não |

## Fluxo de opt-in
1. Configurações → “Ativar avisos” (botão = gesto do usuário).
2. No iOS sem instalação: instruções ilustradas “Compartilhar → Adicionar à Tela de Início”, sem pedir permissão.
3. `Notification.requestPermission()` → `pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })` → `POST /push-subscriptions`.
4. “Enviar teste” → `POST /notifications/test`.
5. “Desativar” → `unsubscribe()` + `DELETE`.

## Política de notificação
- Apenas eventos materiais: `REVISAR_RISCO` confirmado, `AVALIAR_COMPRA`/`AVALIAR_VENDA` por fechamento, `REVISAO_EXTRAORDINARIA` confirmada, resumo semanal (opcional).
- Preliminares intradiários: in-app apenas (configurável).
- Máximo de 3/dia (exceto escalada de risco), quiet hours padrão 21h–8h, `TTL` 6 h, `topic` = `dedupKey`.
- Tela bloqueada: texto genérico por padrão.

## Áudio
- Desligado por padrão. Ativação em Configurações com botão “Testar som” (gesto, satisfaz autoplay).
- Toca somente com app visível e evento novo; nunca em loop; respeita a preferência “silencioso no app”.
- Sempre acompanhado de alerta visual + região `aria-live="polite"` (assertive só para risco N3).

## Testes
Subscriptions expiradas (410), 404, múltiplos dispositivos, dedup, TTL, quiet hours, limite diário, unsubscribe; checklist manual de dispositivo em `specs/evidence/README.md`.
