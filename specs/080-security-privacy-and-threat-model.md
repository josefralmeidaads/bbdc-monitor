# 080 — Segurança, privacidade e modelo de ameaças

## Princípios
Apoio à decisão, nunca execução. Sem credenciais XP, sem ordens, sem scraping, sem APIs privadas. Aprovação humana para GitHub remoto, deploy, custos, instalações de fontes desconhecidas e ações destrutivas.

## Ativos protegidos
Posição e histórico financeiro, preferências, subscriptions push, token do provedor, chave VAPID privada, segredo de sessão.

## STRIDE resumido
| Ameaça | Exemplo | Controle |
|---|---|---|
| Spoofing | Acesso ao dashboard exposto | Login single-user (Argon2id), sessão `HttpOnly/Secure/SameSite=Strict`, rate limit (5/min/IP no login), bloqueio progressivo |
| Tampering | Alterar transações via CSRF | Token CSRF (double-submit) + `SameSite=Strict`; `Idempotency-Key`; audit log |
| Repudiation | “Não alterei o plano” | `audit_logs` imutável com antes/depois |
| Information disclosure | Valor da carteira na tela bloqueada; logs com token | Push genérico; redaction em logs (pino `redact`); segredos só no servidor |
| DoS | Esgotar cota do provedor | Coleta só no worker; cliente nunca chama o provedor; rate limit da API |
| Elevation | Endpoint admin exposto | `/notifications/test` só com flag dev/admin |
| SSRF | URL de notícia buscada no servidor | Allowlist de domínios de fontes; sem fetch de URL arbitrária |
| XSS | Título de notícia malicioso | React escapa por padrão; proibido `dangerouslySetInnerHTML`; CSP estrita |

## Headers
`Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'` (ajustar fontes self-hosted na Fase 2 para remover Google Fonts se possível) · `Strict-Transport-Security` · `X-Content-Type-Options: nosniff` · `Referrer-Policy: no-referrer` · `Permissions-Policy` mínima. CORS: mesma origem.

## Segredos
`.env` (nunca versionado) com `DATABASE_URL`, `SESSION_SECRET`, `BRAPI_TOKEN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. `.env.example` sem segredos reais: só placeholders locais (ex.: senha `troque-esta-senha-local` do PostgreSQL de desenvolvimento, exposto apenas em 127.0.0.1); tokens e chaves sempre vazios. Nada de segredo em `VITE_*`. Scanner de segredos no CI.

## Privacidade (LGPD, uso pessoal)
Minimização (sem CPF, sem nome, sem número de conta). Exportação JSON e exclusão total. Retenção: logs 30 dias; snapshots 24 meses; audit logs enquanto houver dados. Backups criptografados, com restauração testada (Fase 5).

## Evidências E2E
HAR/trace somente em ambiente de teste com dados sintéticos; remover `Authorization`, `Cookie`, `Set-Cookie`, tokens, chaves push e PII antes de persistir (ver [090](090-test-strategy-and-e2e-evidence.md)).
