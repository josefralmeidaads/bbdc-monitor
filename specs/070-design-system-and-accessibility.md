# 070 — Design system “Atlas Finance” e acessibilidade

## Processo e skills
- `ui-ux-pro-max` executada em 09/11/2026 (`search.py "personal finance portfolio monitor dashboard fintech trustworthy calm accessible" --design-system --variance 3 --motion 2 --density 5`).
  - **Aproveitado:** tipografia Lexend (títulos) + Source Sans 3 (texto); paleta neutra com acento azul; checklist (sem emoji como ícone, foco visível, `prefers-reduced-motion`, contraste 4.5:1); antipadrão “taxas pouco claras”.
  - **Descartado:** padrão “Real-Time/Operations Landing” e estilo “Exaggerated Minimalism” (tipografia gigante, GSAP scroll reveal) — servem a landing pages, não a um painel de uso diário.
- `impeccable` (referência `mode-operate.md` lida): superfície em modo **Operate** — o mundo visual empresta só tipo, paleta, densidade e **um movimento-assinatura**; navegação e controles são os padrões da plataforma. O launcher (`scripts/impeccable context`) **não foi executado**: baixaria um binário na primeira execução e isso requer aprovação (RK-14).

## Movimento-assinatura: a “Régua do Plano”
Uma régua horizontal de preço com as faixas do plano (risco 11,50/12,00/12,40 · entrada 12,60–12,90 · custo 12,71 · recuperação 13,40 · venda parcial 14,00–14,50 · realização 15–16 / 17–18 · cenário 18–20) e um marcador do preço atual cujo **contorno indica o frescor** (sólido = fechamento oficial; tracejado = atrasado; vazado = desatualizado), com rótulo textual de idade. Aparece compacta na Visão geral e completa na tela do Ativo. Cor nunca é o único código: cada faixa tem rótulo e padrão.

## Tokens (primitivos → semânticos)
> **Substituída pelo [DESIGN.md](../DESIGN.md) (ticket 05, ADR-0009).** A tabela abaixo é anterior ao protótipo aprovado (ticket 01) e fica só como histórico. Valores vigentes: `packages/ui/src/tokens.css` (cores, verificadas por `tokens.test.ts`) e `packages/ui/src/styles.css` (preset Tailwind 4: tipo Archivo autohospedada, raios 4/6/10/pílula, breakpoints, movimento 120/180 ms com `cubic-bezier(.16,1,.3,1)`).

| Grupo | Tokens semânticos (exemplos) | Claro | Escuro |
|---|---|---|---|
| color | `surface`, `surface-raised`, `rail` (shell), `text`, `text-muted`, `border`, `accent`, `focus-ring` | `#FAFAFA`, `#FFFFFF`, `#14213D`, `#09090B`, `#52525B`, `#E4E4E7`, `#2563EB`, `#1D4ED8` | `#0B0F17`, `#121826`, `#0E1A33`, `#F4F4F5`, `#A1A1AA`, `#27303F`, `#60A5FA`, `#93C5FD` |
| color/estado | `gain`, `loss`, `warn`, `info`, `stale` | `#047857`, `#B91C1C`, `#B45309`, `#1D4ED8`, `#6B7280` | `#34D399`, `#F87171`, `#FBBF24`, `#93C5FD`, `#9CA3AF` |
| space | 4-pt: `0,1,2,3,4,6,8,12,16` (×4 px) | | |
| radius | `sm 6`, `md 10`, `lg 16`, `pill 999` | | |
| type | `display 32/40 Lexend 600`, `title 20/28`, `body 16/24 Source Sans 3`, `caption 13/18`, `numeric` com `font-variant-numeric: tabular-nums` | | |
| shadow | `raised` sutil; no escuro, borda em vez de sombra | | |
| motion | `fast 120ms`, `base 200ms`, `ease-out`; `reduce` ⇒ 0 ms | | |
| breakpoints | `sm 360`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1440`, `3xl 1920` | | |

Contraste de cada par texto/fundo a validar automaticamente (ticket D-01); valores podem ser ajustados para atingir AA.

## Componentes base (shadcn/ui + Radix, Lucide)
> **Ticket 05:** base feita com elementos nativos + Tailwind + Lucide (`packages/ui`), sem shadcn/Radix: nada ainda precisa de diálogo, menu ou popover. shadcn/ui + Radix entraram no ticket 37 (10/11/2026): `cn()`, cva, Card, Popover/InfoTip, DropdownMenu, StatList, Separator (ADR-0009, adendo). `Dialog` (foco preso, `ExplainDialog` do ticket 14) será sobre `<dialog>` nativo, sem Radix Dialog (ADR-0009, sessão 9).

`AppShell` (bottom nav < 1024, sidebar ≥ 1024), `MoneyValue` (pt-BR, sinal textual “+”/“−” e ícone ▲▼), `FreshnessBadge`, `QuoteTransparencyPanel`, `PlanRuler`, `RecommendationCard` + `ExplainDialog`, `ScenarioTable`, `TransactionForm` com confirmação, `AlertHistoryList`, `EmptyState`, `ErrorState`, `OfflineBanner`, `Skeleton`, `ChartWithTable` (Recharts lazy + tabela alternativa).

## Estados obrigatórios por tela
carregando (skeleton) · vazio · erro · offline · atualizando · cotação atrasada · desatualizada · indisponível · mercado fechado · sem pregão.

## Acessibilidade (WCAG 2.2 AA)
- Daltonismo: ganho/perda com sinal, ícone e texto (“alta”, “queda”); faixas da régua com padrões e rótulos.
- Leitor de tela: valores monetários com `aria-label` completo (“lucro bruto de quinze reais e sessenta centavos, mais três vírgula zero sete por cento”); gráficos com resumo textual + tabela.
- Teclado: ordem lógica, skip link, diálogos Radix com foco preso, `Esc` fecha.
- Alvos ≥ 44 × 44 px; zoom 200% sem perda; sem overflow horizontal em 320 px.
- Linguagem calma: sem contagem regressiva, sem vermelho em tela cheia, sem badges excessivos.

## Telas (wireframes na Fase 1 — D-02)
Visão geral · Ativo · Plano e alertas · Notícias · Histórico · Configurações.
