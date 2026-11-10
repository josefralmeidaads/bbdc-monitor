# 080 — Segurança, privacidade e modelo de ameaças

## Princípios
Apoio à decisão, nunca execução. Sem credenciais XP, sem ordens, sem scraping, sem APIs privadas. Aprovação humana para GitHub remoto, deploy, custos, instalações de fontes desconhecidas e ações destrutivas.

## Ativos protegidos
Posição e histórico financeiro, preferências, subscriptions push, token do provedor, chave VAPID privada, hash da senha e sessões (só SHA-256 no banco; [ADR-0012](adr/0012-login-and-session.md)).

## STRIDE resumido
| Ameaça | Exemplo | Controle |
|---|---|---|
| Spoofing | Acesso ao dashboard exposto | Login single-user (Argon2id, senha por `pnpm auth:senha`), cookie `__Host-` `HttpOnly/Secure/SameSite=Strict`, limite 5/min no login (balde único atrás do proxy local), espera progressiva 1→15 min (ADR-0012) |
| Tampering | Alterar transações via CSRF | Token CSRF sincronizador por sessão (`x-csrf-token`, ADR-0012) + `SameSite=Strict`; `Idempotency-Key`; audit log |
| Repudiation | “Não alterei o plano” | `audit_logs` imutável com antes/depois |
| Information disclosure | Valor da carteira na tela bloqueada; logs com token | Push genérico; redaction em logs (pino `redact`); segredos só no servidor |
| DoS | Esgotar cota do provedor | Coleta só no worker; cliente nunca chama o provedor; rate limit da API |
| Elevation | Endpoint admin exposto | `/notifications/test` só com flag dev/admin |
| SSRF | URL de notícia buscada no servidor | Allowlist de domínios de fontes; sem fetch de URL arbitrária |
| XSS | Título de notícia malicioso | React escapa por padrão; proibido `dangerouslySetInnerHTML`; CSP estrita |

## Headers
Página (build/preview, ADR-0012): `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'` (fontes self-hosted; só o dev local libera `'unsafe-inline'` e `ws:`). API: `default-src 'none'; frame-ancestors 'none'`. O celular recebe sempre o build (sobe com o `pnpm dev`, `apps/web/phone-dev.mjs`), nunca o dev · `Strict-Transport-Security` · `X-Content-Type-Options: nosniff` · `Referrer-Policy: no-referrer` · `Permissions-Policy` mínima. CORS: mesma origem.

## Portas e exposição local (revisão complementar de 10/11/2026)
- Tudo escuta só em `127.0.0.1`: web dev 5173, API **3341**, ponte MT5 3340, preview do celular 4180, PostgreSQL 5434. A rede só alcança o que o `tailscale serve --https=8443` publica (o build, nunca o dev).
- **A API saiu da 3333** (decisão do investidor): a 3333 é a API do ZELO_SECURITY_IA, e o Funnel dele (internet, porta 10000) encaminha `/publico` → `127.0.0.1:3333/publico`. Na 3333, a API do BBDC respondia 404 a acessos da internet e, com a API do Zelo nessa porta, o proxy do web do BBDC entregaria o cookie de sessão e o token CSRF a outro app. Nunca voltar para 3333.
- O dev do Vite **recusa** `Host: *.ts.net` (só o preview aceita): um `tailscale serve … 5173` (a doc do Zelo sugere um na 443) daria ao tailnet `/src/**` e `/@fs/**` sem sessão.
- O web do Zelo também usa 5173, sem `strictPort`: suba o BBDC primeiro (o Zelo vai para a 5174); se o Zelo subir antes, o `pnpm dev` do BBDC falha em vez de dividir a porta.

## Segredos
`.env` (nunca versionado) com `DATABASE_URL`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (sem `SESSION_SECRET`: o CSRF é sincronizador por sessão, ADR-0012; a senha fica só como hash no banco). `.env.example` sem segredos reais: só placeholders locais (ex.: senha `troque-esta-senha-local` do PostgreSQL de desenvolvimento, exposto apenas em 127.0.0.1); tokens e chaves sempre vazios. Nada de segredo em `VITE_*`. Scanner de segredos no CI.

## Privacidade (LGPD, uso pessoal)
Minimização (sem CPF, sem nome, sem número de conta). Exportação JSON e exclusão total. Retenção: logs 30 dias; snapshots 24 meses; audit logs enquanto houver dados. Backups criptografados, com restauração testada (Fase 5).

## Evidências E2E
HAR/trace somente em ambiente de teste com dados sintéticos; remover `Authorization`, `Cookie`, `Set-Cookie`, tokens, chaves push e PII antes de persistir (ver [090](090-test-strategy-and-e2e-evidence.md)).
