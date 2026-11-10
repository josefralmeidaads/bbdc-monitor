# 37: Fundação shadcn/ui + Radix no design system (A1)

**What to build:** padronizar o design system `packages/ui` com shadcn/ui + Radix + cva, sem trocar a identidade JFA nem criar cor nova. Primeiro a fundação e os componentes que a tela Posição (ticket 36) usa; o resto migra depois, um componente por vez.

**Blocked by:** —

**Status:** fase 1 done (10/11/2026, sessão 8) · fase 2 ready

- **Prioridade/estimativa:** P1 · 5 pts · **Épico:** [EPIC-05-design-system](../EPIC-05-design-system.md) · origem: plano A1 aprovado em 10/11/2026 (“padronize!”); escopo da fase 1 aprovado por seleção na sessão 8

**Fase 1 — CA (done):**
- [x] Pacotes em `packages/ui`, versões exatas com ≥ 14 dias: `radix-ui@1.8.1`, `class-variance-authority@0.7.1`, `clsx@2.1.1`, `tailwind-merge@3.7.0` (+ `react-dom`/`@types/react-dom` só como dev, para os tipos do Radix). CLI do shadcn não vira dependência (`components.json` pronto para `pnpm dlx shadcn`).
- [x] `cn()` (`packages/ui/src/cn.ts`) com o `tailwind-merge` configurado para a escala própria (cores, `text-body/answer/note/detail`, raios `xs/sm/md/pill`). Teste `cn.test.ts` prova o defeito evitado: sem configuração, `cn("text-note","text-ink-2")` apagava o tamanho.
- [x] Apelidos do shadcn (`--color-background`, `card`, `popover`, `muted`, `border`, `ring`…) em `styles.css` `@theme inline`, apontando para os tokens existentes: **nenhum valor novo**; `tokens.css` continua fonte única (o `tokens.test.ts` segue validando AA).
- [x] `Button` em cva (`primary`, `secondary`, `soft`, `ghost`, `surface` × `default`, `compact`, `icon`) com `asChild` (Slot do Radix): links do roteador com cara de botão, sem `<button>` aninhado. Visual das variantes antigas igual.
- [x] `Badge` em cva (mesmas classes).
- [x] Novos: `Card` (+ `CardHeader/Title/Eyebrow/Description/Content/Footer`, `asChild`), `Popover`, `InfoTip` (ícone (i) com popover; toque no celular), `DropdownMenu` (+ `RadioGroup/RadioItem/Label`), `StatList`/`StatItem` (lista rótulo → valor, `layout: row | value-first`), `Separator` (Radix).
- [x] Utilitário tipográfico `type-figure` (número-resposta da Posição).
- [x] CSP estrita do celular respeitada: `DropdownMenu` sempre `modal={false}` (o modo modal injeta `<style>` via react-remove-scroll); portais abrem dentro do `<main>` (`portalContainer()`), o que satisfaz o axe `region`.
- [x] `pnpm test` 261/261 · `test:integration` 51/51 · `test:e2e` 178 + 2 pulados · typecheck · lint · build (saída real, 10/11/2026, depois do code-review).

**Fase 2 — ready (revisada na sessão 9; um componente por vez, E2E/axe verdes a cada um e no projeto `csp-strict` do ticket 38, comparação por print):** `Dialog` sobre `<dialog>` nativo + `NativeSelect` (bloco 2 do RETOMADA) · `ChipRadios` (tela do ativo) → ToggleGroup do Radix · controles internos do `DataTable` → `Button`/`NativeSelect` · `Disclosure` sobre `<details>` nativo com ícone Lucide · `Text`/`Heading` (cva) · `Input` + `PasswordField` (smell do 19). **`ThemeSelector` fica** (rádios nativos, acessíveis). **Nunca** Radix `Dialog`/`Select` (injetam `<style>`, provado na sessão 9); nonce por requisição só como alternativa registrada em ADR.

**Testes:** `cn.test.ts`; E2E da Posição (menu do Radix por teclado, popover, axe com o menu aberto, nos dois temas); `radius.test.ts` e `tokens.test.ts` seguem valendo.

## Comments
- 10/11/2026 (sessão 9, auditoria): fase 2 revisada — `Dialog` sobre `<dialog>` nativo e `NativeSelect` (Radix Dialog/Select injetam `<style>` e quebram a CSP do celular; provado); `ThemeSelector` **fica** (nativo e acessível); `Disclosure` sobre `<details>` nativo; `Text`/`Heading` (cva) para tirar tipografia/cor soltas das telas; `Input` + `PasswordField`. Ordem no RETOMADA §2 (blocos 2 e 3).
