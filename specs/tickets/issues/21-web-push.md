# 21: Web Push

**What to build:** ativar avisos por gesto, receber push de teste, desativar; o worker entrega eventos da outbox com retry e registra cada entrega.

**Blocked by:** 15, 19, 20

**Status:** ready-for-agent

- **Alias:** A-04 · **Prioridade/estimativa:** P1 · 8 pts · **Épico:** [EPIC-04-alerts-push](../EPIC-04-alerts-push.md)

**CA:**
- [ ] iOS sem instalação ⇒ instruções, sem pedir permissão.
- [ ] 404/410 desativam a subscription; 429/5xx com backoff + jitter (máx. 5).
- [ ] Vários dispositivos recebem; o mesmo `dedupKey` nunca gera dois pushes.
- [ ] VAPID privada só no servidor.
**Testes:** integração com servidor de push fake; E2E de opt-in com permissão concedida no contexto.

## Comments
