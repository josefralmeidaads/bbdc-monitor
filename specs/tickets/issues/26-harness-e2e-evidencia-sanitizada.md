# 26: Harness E2E + evidência sanitizada

**What to build:** `pnpm test:e2e` roda smoke em desktop e mobile e salva trace, screenshots e HAR sanitizado em `specs/evidence/e2e/`.

**Blocked by:** 06

**Status:** ready-for-agent

- **Alias:** F-02 · **Prioridade/estimativa:** P0 · 3 pts · **Épico:** [EPIC-01-foundation](../EPIC-01-foundation.md)

**CA:**
- [ ] Sanitizador remove `Authorization`, `Cookie`, `Set-Cookie`, CSRF, chaves push e PII (teste unitário com fixture “suja”).
- [ ] axe roda em cada página do smoke.
**Testes:** unit do sanitizador; E2E smoke.

## Comments
