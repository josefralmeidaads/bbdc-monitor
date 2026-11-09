# EPIC-06 — Security & quality

Objetivo: nada exposto sem autenticação, segredos protegidos, revisão independente. Requisitos: RF-14; RNF-08; spec 080; critério final 9.

## 19 · Login single-user, CSRF, headers e CSP (S-01) — P0 antes de exposição · 5 pts
**Entrega:** tela de login; todas as rotas (exceto `/health`) exigem sessão; mutations exigem CSRF; headers de segurança e CSP ativos.
**Bloqueado por:** 06.
**CA:**
- [ ] Senha com Argon2id; rate limit 5/min/IP; mensagens genéricas.
- [ ] Cookie `HttpOnly; Secure; SameSite=Strict`; sem token em `localStorage`.
- [ ] Nenhum campo pede credencial XP.
**Testes:** integração 401/403; E2E de login; teste de headers.

## 31 · Experimento Preact/compat (S-07) — P2 · 3 pts
**Bloqueado por:** 28. **CA:** [ ] Todos os critérios do ADR-0001 medidos com evidência. [ ] Resultado registrado no ADR (aprovado ou encerrado).

## 32 · Hardening (S-06) — P0 antes de exposição · 3 pts
**Entrega:** threat model revisado contra o código real, `code-review` completo, `pnpm audit`, scanner de segredos e runbooks escritos.
**Bloqueado por:** 21, 29.
**CA:** [ ] Zero achado crítico/alto aberto. [ ] Runbooks da spec 100 escritos e um deles ensaiado.

## 33 · Estudo de hospedagem (S-08) — P2 · 2 pts
**Entrega:** comparação de custos e operação (VPS Hostinger + Docker + Caddy × gerenciados). **Não contratar nem publicar.**
**Bloqueado por:** 32.
**CA:**
- [ ] Custo mensal real de cada opção (PostgreSQL, backup, worker persistente, domínio, HTTPS) com fonte e data.
- [ ] Recomendação justificada e plano de recuperação.
- [ ] Nenhum recurso contratado ou publicado.
