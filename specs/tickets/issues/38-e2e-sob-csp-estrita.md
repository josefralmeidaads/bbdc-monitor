# 38: E2E sob a CSP estrita do celular

**What to build:** um projeto Playwright que roda contra o **build** (`vite preview`, mesma CSP estrita que o celular recebe, ADR-0012) e falha em qualquer violação de CSP. Hoje o `pnpm test:e2e` roda no Vite de dev, que libera `'unsafe-inline'`, então nenhum teste prova o que o celular vê.

**Blocked by:** —

**Status:** ready-for-agent (aprovado como 1º bloco pelo investidor em 10/11/2026, sessão 9)

- **Prioridade/estimativa:** P1 · 2 pts · **Épico:** [EPIC-06-security-quality](../EPIC-06-security-quality.md) · origem: auditoria da sessão 9

**CA:**
- [ ] Script `pnpm test:e2e:csp`: `vite build` + `vite preview` numa porta própria (nunca 4180, que é do celular do investidor, nem 5173), com os mocks de `e2e/tests/fixtures.ts`.
- [ ] `addInitScript` registra `securitypolicyviolation`; qualquer evento falha o teste com a diretiva e o elemento.
- [ ] Roteiro: Posição → menu “Ordenar” → os dois (i) → “Detalhes: BBDC3” (tabela aberta) → “Como ler este gráfico” → Configurações (trocar tema) → Início; em 390 e 1440 px.
- [ ] Teste negativo: injetar `<style>` e esperar a violação (prova do detector).
- [ ] Cabeçalho CSP do preview sem `'unsafe-inline'` (asserção).
- [ ] Documentado no CLAUDE.md (Comandos) e no README.
**Testes:** o próprio projeto; rodar isolado (não em paralelo com `test:e2e`).

## Comments
- 10/11/2026 (sessão 9): prova manual feita com script descartável — build estrito sem violação no roteiro acima; `<style>` injetada e atributo `style` bloqueados; estilo via CSSOM passa. Radix Dialog 1.3.1 e Select 2.4.1 injetam `<style>` (ver bloco 2 do RETOMADA).
