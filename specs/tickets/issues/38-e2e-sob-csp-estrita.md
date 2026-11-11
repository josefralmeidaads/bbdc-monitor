# 38: E2E sob a CSP estrita do celular

**What to build:** um projeto Playwright que roda contra o **build** (`vite preview`, mesma CSP estrita que o celular recebe, ADR-0012) e falha em qualquer violação de CSP. Hoje o `pnpm test:e2e` roda no Vite de dev, que libera `'unsafe-inline'`, então nenhum teste prova o que o celular vê.

**Blocked by:** —

**Status:** done (11/11/2026, sessão 11) — falta só o commit (aguardando o investidor)

- **Prioridade/estimativa:** P1 · 2 pts · **Épico:** [EPIC-06-security-quality](../EPIC-06-security-quality.md) · origem: auditoria da sessão 9

**CA:**
- [x] Script `pnpm test:e2e:csp`: `vite build` + `vite preview` numa porta própria (nunca 4180, que é do celular do investidor, nem 5173), com os mocks de `e2e/tests/fixtures.ts`.
- [x] `addInitScript` registra `securitypolicyviolation`; qualquer evento falha o teste com a diretiva e o elemento.
- [x] Roteiro: Posição → menu “Ordenar” → os dois (i) → “Detalhes: BBDC3” (tabela aberta) → “Como ler este gráfico” → Configurações (trocar tema) → Início; em 390 e 1440 px.
- [x] Teste negativo: injetar `<style>` e esperar a violação (prova do detector).
- [x] Cabeçalho CSP do preview sem `'unsafe-inline'` (asserção).
- [x] Documentado no CLAUDE.md (Comandos) e no README.
**Testes:** o próprio projeto; rodar isolado (não em paralelo com `test:e2e`).

## Comments
- 11/11/2026 (sessão 11): `e2e/playwright.csp.config.ts` builda em `apps/web/dist-csp` (não disputa o `dist` do celular) e serve `vite preview` na **4181**; projetos `csp-desktop`/`csp-mobile` (`e2e/csp/csp.spec.ts`: cabeçalho sem `unsafe-*`, roteiro sem violação, `<style>` injetada ⇒ violação) + a suíte `tests/` inteira contra o build (projetos mantêm os nomes `desktop`/`mobile`: o `shell.spec` decide o layout pelo nome). Resultado real: **188 passaram, 2 pulados**. A auditoria achou e corrigiu 2 defeitos anteriores: (1) Zod 4 testa `Function("")` ao criar schemas ⇒ `script-src eval` reportado ⇒ `import "@bbdc/contracts/strict-csp"` (Zod `jitless`) como **1º import** de `apps/web/src/main.tsx` (não vale para API/worker); (2) CSS minificado entrega `#fff` e as cores do canvas só liam 6 dígitos ⇒ tema claro das etiquetas errado no celular (`last-price-tag.ts` lê `#rgb`). Varredura extra: 8 telas × 390/1440 px × claro/escuro = 0 violação.
- 10/11/2026 (sessão 9): prova manual feita com script descartável — build estrito sem violação no roteiro acima; `<style>` injetada e atributo `style` bloqueados; estilo via CSSOM passa. Radix Dialog 1.3.1 e Select 2.4.1 injetam `<style>` (ver bloco 2 do RETOMADA).
