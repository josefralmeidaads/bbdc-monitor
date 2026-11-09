# EPIC-04 — Alerts, PWA & push

Objetivo: plano versionado, rótulos de triagem explicados, alertas idempotentes e push honesto. Requisitos: RF-02, RF-06, RF-09, RF-10, RF-11, RF-16; DR-08..16, DR-18; ADR-0003, ADR-0004; specs 060; critérios finais 5 e 6.

## 14 · Plano versionado + recomendação (A-01) — P0 · 5 pts
**Entrega:** a Visão geral mostra o rótulo atual (`MANTER` por padrão) e “Entender motivo” abre regra, versão do plano, cotação usada, confiança, limitações e ação manual sugerida.
**Bloqueado por:** 07, 11.
**CA:**
- [ ] Sem gatilho ⇒ `MANTER`. Dado `DESATUALIZADO`/`INDISPONIVEL` ⇒ `DADOS_INSUFICIENTES`.
- [ ] Nenhum texto imperativo de compra/venda; disclaimer presente.
**Testes (TDD):** `evaluatePlan` com DR-08/DR-10; E2E do diálogo.

## 15 · Gatilhos por fechamento + dedup + histórico + silenciar (A-02) — P0 · 5 pts
**Entrega:** após o fechamento, o job avalia o plano e grava eventos únicos por episódio; a tela “Plano e alertas” lista o histórico e permite silenciar/reativar.
**Bloqueado por:** 10, 14.
**CA:**
- [ ] Fechamento < 12,40 ⇒ um `REVISAR_RISCO` por episódio; 12,00 e 11,50 escalam.
- [ ] Recuperação 13,40 conforme DR-11 (2 fechamentos oficiais ≥ 13,40 + volume ≥ média de 20 pregões); reserva mínima R$ 200,00 (DR-12).
- [ ] Histerese R$ 0,10; reexecução do job não duplica eventos.
- [ ] Evento + outbox na mesma transação; nenhum push dentro da transação.
**Testes:** domínio (dedupKey, histerese); integração com dois jobs concorrentes.

## 16 · Edição do plano + Régua do Plano (A-03) — P1 · 5 pts
**Entrega:** editar faixas com diálogo de confirmação mostrando o diff; cada alteração cria nova versão; a Régua do Plano mostra faixas e preço com contorno de frescor.
**Bloqueado por:** 14.
**CA:** [ ] `If-Match` desatualizado ⇒ 412. [ ] Eventos antigos mantêm a versão original. [ ] A régua é legível sem cor (padrões e rótulos).

## 18 · Eventos preliminares intradiários (A-08) — P1 · 3 pts
**Entrega:** com cotação `ATRASADO`, cruzamentos aparecem como “preliminar” no app, sem push por padrão.
**Bloqueado por:** 09, 15.
**CA:** [ ] No máximo 1 preliminar por nível por pregão. [ ] Texto cita a idade do dado.

## 20 · PWA instalável e offline (A-09) — P1 · 3 pts
**Entrega:** app instalável (manifest, ícones originais), shell offline, banner “Offline — dado de dd/MM/yyyy HH:mm”, atualização do SW com prompt.
**Bloqueado por:** 07.
**CA:** [ ] E2E offline mostra o banner e nunca “ao vivo”. [ ] Nenhuma resposta autenticada servida a outro usuário/contexto.

## 21 · Web Push (A-04) — P1 · 8 pts
**Entrega:** ativar avisos por gesto, receber push de teste, desativar; o worker entrega eventos da outbox com retry e registra cada entrega.
**Bloqueado por:** 15, 19, 20.
**CA:**
- [ ] iOS sem instalação ⇒ instruções, sem pedir permissão.
- [ ] 404/410 desativam a subscription; 429/5xx com backoff + jitter (máx. 5).
- [ ] Vários dispositivos recebem; o mesmo `dedupKey` nunca gera dois pushes.
- [ ] VAPID privada só no servidor.
**Testes:** integração com servidor de push fake; E2E de opt-in com permissão concedida no contexto.

## 22 · Quiet hours, limite diário e privacidade (A-10) — P1 · 3 pts
**Bloqueado por:** 21. **CA:** [ ] 21h–8h por padrão; [ ] máx. 3/dia, exceto escalada de risco; [ ] texto genérico na tela bloqueada por padrão.

## 23 · Som opcional em primeiro plano (A-05) — P2 · 2 pts
**Bloqueado por:** 21. **CA:** [ ] Só após consentimento + gesto; [ ] alternativa visual + `aria-live`; [ ] nunca em background.

## 24 · Notícias com proveniência (A-06) — P1 · 5 pts
**Entrega:** lista de notícias da fonte aprovada no ticket 03 com fonte, data, link e motivo; marcar como material ⇒ `REVISAO_EXTRAORDINARIA`.
**Bloqueado por:** 03, 15.
**CA:** [ ] Dedup por URL canônica; [ ] sem fonte aprovada ⇒ módulo desabilitado com explicação; [ ] allowlist de domínios (anti-SSRF).

## 30 · Homologação manual de push (A-07) — P1 · 2 pts
**Bloqueado por:** 21, 22.
**CA:** [ ] Checklist preenchido para iPhone (PWA instalado) e Chrome desktop, com prints sanitizados; Android quando disponível; limitações observadas registradas.
