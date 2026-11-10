# ADR-0012 — Login single-user: senha Argon2id no banco, sessão opaca, CSRF sincronizador e celular servindo o build

**Status:** aceito (10/11/2026, decisões do investidor por seleção) · **Relaciona:** spec [080](../080-security-privacy-and-threat-model.md), ticket 19 (S-01), RF-14 · **Contradiz em parte a spec 080:** CSRF double-submit + `SESSION_SECRET` e “rate limit 5/min/IP” (ver Decisão 3 e 4).

## Contexto
- O app é **single-user** e passou a ser aberto no celular pelo Tailscale (`pnpm celular`, HTTPS na 8443, só o tailnet). Sem login, qualquer aparelho do tailnet via a carteira.
- A spec 080 previa Argon2id, cookie `HttpOnly/Secure/SameSite=Strict`, CSRF **double-submit** assinado com `SESSION_SECRET`, limite **5/min/IP** e bloqueio progressivo.
- A revisão de segurança do ticket 19 achou (ALTO) que `pnpm celular` publicava o **servidor de dev** do Vite: `/src/**` e `/@fs/**` (código, seed, specs) saíam sem sessão e a CSP era a relaxada do dev.
- Tudo chega à API por proxy local (Vite ou `tailscale serve`): o IP de origem visto pela API é sempre `127.0.0.1`.

## Opções consideradas
1. **CSRF:** double-submit assinado (`SESSION_SECRET` no `.env`) × **token sincronizador por sessão** guardado no banco junto da sessão.
2. **Sessão:** JWT/cookie assinado × **identificador opaco** com só o SHA-256 no banco.
3. **Celular:** dev com bloqueio de caminhos × **build estático** (`vite preview`) × servir o build pela API.

## Decisão
1. **Senha:** só o hash **Argon2id** (`@node-rs/argon2`) na tabela `app_credential`, definida/trocada por `pnpm auth:senha` (o investidor digita no terminal, sem eco; recusa entrada por pipe). Nunca no `.env`, no chat ou em log. O mesmo comando zera a espera progressiva.
2. **Sessão:** cookie `__Host-bbdc_session` (`HttpOnly; Secure; SameSite=Strict; Path=/`, sem `Domain`) com valor aleatório opaco; o banco (`auth_sessions`) guarda só o SHA-256. Validade de **30 dias**, renovada no uso no máximo 1×/hora. Login novo encerra a sessão anterior do mesmo aparelho. “Sair deste aparelho” apaga a sessão. Nada em `localStorage`.
3. **CSRF = sincronizador:** cada sessão tem um token aleatório próprio, entregue pela API no login e em `GET /api/v1/auth/session` e exigido no cabeçalho `x-csrf-token` em toda mutação (403 genérico se faltar ou divergir), somado a `SameSite=Strict`. **Dispensa o `SESSION_SECRET`** da spec 080: não há segredo de assinatura para vazar nem rotacionar, e o token morre com a sessão.
4. **Limite de login:** `@fastify/rate-limit` com **5/min** só na rota de login, mais **espera progressiva** no banco (5 erros ⇒ 1 min, dobrando até 15 min; contagem atômica com `FOR UPDATE`). Como todo acesso chega por proxy em `127.0.0.1`, o “por IP” da spec vira, na prática, **um balde único** — adequado a um app de um usuário só.
5. **Respostas:** 401/403/429 em `problem+json` pt-BR com a mesma mensagem genérica (não diz se a senha ou o bloqueio foi o motivo).
6. **Cabeçalhos:** API com `helmet` (CSP `default-src 'none'; frame-ancestors 'none'`, `no-referrer`, `nosniff`, **HSTS**) + `Permissions-Policy` mínima. Página com CSP própria pelo Vite: **estrita no build/preview** (`'self'`, sem `'unsafe-inline'`, sem fontes externas) e **relaxada só no dev** (`'unsafe-inline'` para React Refresh, `ws:`/`wss:` para HMR).
7. **Celular serve o build:** desde 10/11/2026 sobe com o `pnpm dev` (`apps/web/phone-dev.mjs`, tarefa `dev:phone` do Turborepo; o `pnpm celular` saiu): `vite build --watch` refaz o build a cada mudança, `vite preview` em `127.0.0.1:4180` (4173 é de outro projeto) e `tailscale serve --https=8443` para ele; `/api` segue por proxy para a API. Ctrl+C desliga a 8443 e encerra build e preview; falha aqui nunca derruba web/API/worker; `PHONE_ENABLED=false` desliga. O dev do Vite recusa `Host: *.ts.net` (só o preview aceita).

## Consequências
- `SESSION_SECRET` sai da lista de segredos da spec 080.
- **Risco aceito:** qualquer aparelho do tailnet pode errar a senha de propósito e travar o login por até 15 min. Mitigação: ACL do Tailscale (só os aparelhos do investidor alcançam o PC) e `pnpm auth:senha` destrava na hora.
- `__Host-` exige `Secure`: em `http://127.0.0.1` o Chrome aceita (localhost é contexto seguro); Safari e Firefox de desktop podem recusar o cookie em HTTP. O iPhone usa o HTTPS do Tailscale, onde funciona.
- HSTS só tem efeito no HTTPS do Tailscale; a página do preview não o envia (o `tailscale serve` cuida do TLS). O do helmet vem com `includeSubDomains` (180 dias) e chega ao celular pelas respostas de `/api` no host `*.ts.net`: fixa HTTPS naquele nome e subnomes, o que já é o caso de todo `tailscale serve` — aceito.
- Testes: integração (401/403/429, corrida da contagem, sessão órfã), E2E de login com CSRF e CSP sem violação no login e no gráfico.

## Critérios de revisão
- Mais de um usuário ou exposição fora do tailnet (Funnel, VPS) ⇒ rever limite por IP real (`trustProxy`), CSRF e HSTS na página.
- Se a API passar a servir o build, a CSP da página muda de lugar (do Vite para a API).
