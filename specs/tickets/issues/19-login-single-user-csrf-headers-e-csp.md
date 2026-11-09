# 19: Login single-user, CSRF, headers e CSP

**What to build:** tela de login; todas as rotas (exceto `/health`) exigem sessão; mutations exigem CSRF; headers de segurança e CSP ativos.

**Blocked by:** 06

**Status:** ready-for-agent

- **Alias:** S-01 · **Prioridade/estimativa:** P0 antes de exposição · 5 pts · **Épico:** [EPIC-06-security-quality](../EPIC-06-security-quality.md)

**CA:**
- [ ] Senha com Argon2id; rate limit 5/min/IP; mensagens genéricas.
- [ ] Cookie `HttpOnly; Secure; SameSite=Strict`; sem token em `localStorage`.
- [ ] Nenhum campo pede credencial XP.
**Testes:** integração 401/403; E2E de login; teste de headers.

## Comments
