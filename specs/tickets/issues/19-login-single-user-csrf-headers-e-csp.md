# 19: Login single-user, CSRF, headers e CSP

**What to build:** tela de login; todas as rotas (exceto `/health`) exigem sessão; mutations exigem CSRF; headers de segurança e CSP ativos.

**Blocked by:** 06

**Status:** done (10/11/2026 — [ADR-0012](../../adr/0012-login-and-session.md))

- **Alias:** S-01 · **Prioridade/estimativa:** P0 antes de exposição · 5 pts · **Épico:** [EPIC-06-security-quality](../EPIC-06-security-quality.md)

**CA:**
- [x] Senha com Argon2id; rate limit 5/min/IP (na prática balde único atrás do proxy local, ADR-0012); mensagens genéricas.
- [x] Cookie `HttpOnly; Secure; SameSite=Strict`; sem token em `localStorage`.
- [x] Nenhum campo pede credencial XP.
**Testes:** integração 401/403; E2E de login; teste de headers.

## Comments
- **10/11/2026 (sessão 5) — decisões do investidor (seleção):** pacotes `@fastify/cookie@11.1.3`, `@fastify/rate-limit@11.2.1`, `@fastify/helmet@13.2.0`, `@node-rs/argon2@2.2.2`; senha no banco definida por `pnpm auth:senha`; sessão de 30 dias renovando com o uso; espera progressiva (1→15 min) depois de 5 erros; celular passa a servir o **build** (achado da revisão de segurança).
- **Feito (TDD; saída real):** integração 45/45 (12 de login/sessão/CSRF/limite/corrida/sessão órfã), unit 240/240 (`lockoutAfter`), E2E 142 + 2 pulados (6 de login: sem sessão, senha errada, senha certa, sair com CSRF, sessão expirada, CSP sem violação), CSP estrita do build conferida no login e no gráfico. `code-review` (Standards + Spec/segurança) aplicado em parte: limite 5/min, 429 pt-BR genérico, contagem atômica, sessão anterior encerrada, opções de cookie e corpo da sessão sem repetição, relógio explícito.
- **Falta:** celular servindo o build (achado ALTO), ADR-0012 + spec 080 + GLOSSARY + matriz RF-14, smells restantes, marcar CA. Detalhes em RETOMADA §2 item 1.
- **10/11/2026 (sessão 6) — fechamento:** `pnpm celular` passa a publicar o **build** (`vite preview` em 127.0.0.1:4180, PID guardado em `apps/web/node_modules/.cache/celular/`; `off` encerra só o processo com `INVEST_MONITOR` e `preview` na linha de comando). Conferido pelo endereço do tailnet: `/src/main.tsx` e `/@fs/...` devolvem só o `index.html`, CSP estrita, `/api/v1/portfolio` 401 sem sessão, `/api/v1/health` 200. ADR-0012 escrito; spec 080, GLOSSARY (Credencial, Sessão, Espera progressiva), RF-14 e índice de ADRs atualizados. Smells: `apiProxy` único no Vite, `PERMISSIONS_POLICY` em `@bbdc/config`, `sessionCookieOf` em `test-support`. `code-review` do delta (Standards + Spec/segurança): sem violação nem achado alto; aplicados `taskkill` protegido, preview não fica órfão se o Tailscale falhar, PID preservado se a consulta falhar, `off` repetido sem erro, nota do HSTS `includeSubDomains` no ADR. Ficaram de fora (juízo): campo de senha como componente em `packages/ui`; `allowedHosts` restrito ao nome da máquina. Saída real: unit 240/240, integração 45/45, E2E 142 + 2 pulados, typecheck 10/10, lint 0, build ok, audit 0 (depois disso só mudaram `scripts/phone.mjs`, uma linha em branco do `app.ts` e docs; lint e ciclo on/off/off/on refeitos).
