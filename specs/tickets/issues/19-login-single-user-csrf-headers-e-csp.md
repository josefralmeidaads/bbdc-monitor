# 19: Login single-user, CSRF, headers e CSP

**What to build:** tela de login; todas as rotas (exceto `/health`) exigem sessão; mutations exigem CSRF; headers de segurança e CSP ativos.

**Blocked by:** 06

**Status:** in-progress (10/11/2026 — código principal pronto; falta celular servindo o build, ADR-0012 e docs: RETOMADA §2 item 1)

- **Alias:** S-01 · **Prioridade/estimativa:** P0 antes de exposição · 5 pts · **Épico:** [EPIC-06-security-quality](../EPIC-06-security-quality.md)

**CA:**
- [ ] Senha com Argon2id; rate limit 5/min/IP; mensagens genéricas.
- [ ] Cookie `HttpOnly; Secure; SameSite=Strict`; sem token em `localStorage`.
- [ ] Nenhum campo pede credencial XP.
**Testes:** integração 401/403; E2E de login; teste de headers.

## Comments
- **10/11/2026 (sessão 5) — decisões do investidor (seleção):** pacotes `@fastify/cookie@11.1.3`, `@fastify/rate-limit@11.2.1`, `@fastify/helmet@13.2.0`, `@node-rs/argon2@2.2.2`; senha no banco definida por `pnpm auth:senha`; sessão de 30 dias renovando com o uso; espera progressiva (1→15 min) depois de 5 erros; celular passa a servir o **build** (achado da revisão de segurança).
- **Feito (TDD; saída real):** integração 45/45 (12 de login/sessão/CSRF/limite/corrida/sessão órfã), unit 240/240 (`lockoutAfter`), E2E 142 + 2 pulados (6 de login: sem sessão, senha errada, senha certa, sair com CSRF, sessão expirada, CSP sem violação), CSP estrita do build conferida no login e no gráfico. `code-review` (Standards + Spec/segurança) aplicado em parte: limite 5/min, 429 pt-BR genérico, contagem atômica, sessão anterior encerrada, opções de cookie e corpo da sessão sem repetição, relógio explícito.
- **Falta:** celular servindo o build (achado ALTO), ADR-0012 + spec 080 + GLOSSARY + matriz RF-14, smells restantes, marcar CA. Detalhes em RETOMADA §2 item 1.
