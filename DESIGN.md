---
name: BBDC Monitor — Atlas Finance
description: Revisão calma de um plano de investimento, lida como uma bula.
colors:
  ground-night: "#0f1622"
  sheet-night: "#151f2e"
  sheet-night-raised: "#1b2638"
  paper-ink: "#ece8df"
  ink-muted-night: "#b6bdca"
  ink-faint-night: "#8e98a8"
  rule-night: "#263247"
  rule-strong-night: "#3d4b63"
  link-night: "#a9c1ff"
  gain-night: "#86d4a8"
  loss-night: "#ff9e93"
  ground-paper: "#f6f4ee"
  sheet-paper: "#ffffff"
  sheet-paper-raised: "#efece4"
  ink-day: "#15171c"
  ink-muted-day: "#474e5c"
  ink-faint-day: "#5f6673"
  rule-day: "#ddd8cc"
  rule-strong-day: "#b9b2a3"
  link-day: "#1f47b8"
  gain-day: "#1b6b43"
  loss-day: "#a3231b"
  tarja-ambar: "#e8a614"
  on-tarja-ambar: "#1a1300"
  tarja-vermelha: "#c4302b"
  on-tarja-vermelha: "#ffffff"
  tarja-preta: "#04060a"
  focus-night: "#a9c1ff"
  selection-night: "#2c4170"
  focus-day: "#1f47b8"
  selection-day: "#cdd9ff"
  tarja-ambar-day: "#f2b01e"
  tarja-vermelha-day: "#b71c1c"
  tarja-preta-day: "#15171c"
  on-tarja-preta-day: "#f6f4ee"
typography:
  verdict:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "clamp(40px, 11vw, 64px)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.01em"
  page-title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.15
  question:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 750
    lineHeight: 1.2
    letterSpacing: "0.05em"
  answer:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  note:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  dialog-title:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.2
  tarja:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.03em"
  tarja-detail:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 450
    lineHeight: 1.4
  caption:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
  ruler-label:
    fontFamily: "Archivo, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 400
    lineHeight: 1.2
    letterSpacing: "0.04em"
rounded:
  xs: "4px"
  sm: "6px"
  md: "10px"
  pill: "999px"
spacing:
  "1": "4px"
  "2": "8px"
  "3": "12px"
  "4": "16px"
  "5": "24px"
  "6": "32px"
  "7": "48px"
  "8": "64px"
components:
  button-primary:
    backgroundColor: "{colors.paper-ink}"
    textColor: "{colors.ground-night}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "44px"
  button-secondary:
    textColor: "{colors.paper-ink}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "44px"
  tarja-ambar:
    backgroundColor: "{colors.tarja-ambar}"
    textColor: "{colors.on-tarja-ambar}"
    padding: "12px 16px"
  tarja-vermelha:
    backgroundColor: "{colors.tarja-vermelha}"
    textColor: "{colors.on-tarja-vermelha}"
    padding: "12px 16px"
  tarja-preta:
    backgroundColor: "{colors.tarja-preta}"
    textColor: "{colors.paper-ink}"
    padding: "12px 16px"
  bottom-nav:
    backgroundColor: "{colors.sheet-night}"
    textColor: "{colors.ink-muted-night}"
    height: "64px"
---

# Design System: BBDC Monitor — Atlas Finance

> Documentado a partir do protótipo construído (`prototype/index.html`, ticket 01) em 09/11/2026. O build é a fonte da verdade; quando este arquivo e o código divergirem, corrija este arquivo.

## Overview

Uma bula brasileira lida à noite: perguntas diretas em caixa-alta condensada, respostas curtas, “contraindicações” à vista. A interface responde primeiro **“preciso fazer algo?”** e só depois mostra números. O tom é calmo e factual; nada de estética de home broker. Dois movimentos-assinatura carregam o mundo:

- **A tarja:** uma faixa horizontal de ponta a ponta, com texto, que só aparece quando o plano pede revisão (âmbar = avaliar, vermelha = revisar risco, preta com filete = dados insuficientes). Sem tarja = manter.
- **A régua do plano:** uma escala horizontal com as faixas do plano em que o preço atual é um traço cuja **forma** diz a procedência: sólido = fechamento oficial; tracejado = atrasado; meia altura = desatualizado; ausente = sem preço.

Tema escuro é o padrão, porque o uso principal é no iPhone, à noite, após o pregão. O tema claro é o papel da bula.

## Colors

Estratégia: **contida, com cor fazendo trabalho**. Fundo tingido de azul-noite, texto cor de papel, filetes finos. As únicas cores saturadas são as tarjas e os sinais de ganho/perda.

### Primary
- **Papel (paper-ink)** `#ece8df` no escuro / **Tinta (ink-day)** `#15171c` no claro: texto principal e botão primário (fundo papel, texto tinta).

### Neutral
- Fundo noite `#0f1622`, folha `#151f2e`, folha elevada `#1b2638`; filetes `#263247` / `#3d4b63`.
- Fundo papel `#f6f4ee`, folha `#ffffff`, folha elevada `#efece4`; filetes `#ddd8cc` / `#b9b2a3`.
- Texto secundário e terciário: `#b6bdca` / `#8e98a8` (noite), `#474e5c` / `#5f6673` (dia).

### Named Rules
- **Regra da tarja:** cor saturada de estado vive só na tarja, de ponta a ponta, sempre com texto. Nunca como borda lateral de cartão.
- **Regra do sinal:** ganho/perda sempre com sinal (+/−), ícone de tendência e texto para leitor de tela; a cor (`gain`/`loss`) é reforço. Dado desatualizado tira a cor dos deltas (tons neutros).
- **Contraste verificado automaticamente (`pnpm test`, `packages/ui/src/tokens.test.ts`):** todos os pares texto/fundo ≥ 4,5:1 e o anel de foco ≥ 3:1 nos dois temas. Menores em 09/11/2026: `ink-3` sobre folha elevada — 4,89:1 (claro) e 5,22:1 (escuro); anel de foco ≥ 6,71:1.
- **Tema claro das tarjas:** âmbar `#f2b01e`, vermelha `#b71c1c`, preta `#15171c` com texto `#f6f4ee` (a preta clara não tem filete). Foco `#a9c1ff` / `#1f47b8`; seleção de texto `#2c4170` / `#cdd9ff`.

## Typography

Uma família só: **Archivo** (eixo de largura 62–125). **Autohospedada** desde o ticket 05 (`@fontsource-variable/archivo`, eixos de peso e largura, `font-display: swap`); nada de Google Fonts em runtime (CSP). O protótipo ainda usa o Google Fonts. Algarismos tabulares em tudo (`font-variant-numeric: tabular-nums`).

### Hierarchy
- **Veredito** (o rótulo do plano: MANTER, AVALIAR COMPRA…): 40–64 px, peso 800, largura 62%, caixa-alta.
- **Título de página:** 30 px, peso 700, largura 80%.
- **Pergunta da bula** (h2 de seção): 18 px, peso 750, largura 72%, caixa-alta, espaçamento 0,05em. É o próprio título; nunca há rótulo acima dele.
- **Título de diálogo:** 22 px. **Tarja:** 15 px caixa-alta + detalhe de 14 px.
- **Resposta:** 17 px. **Corpo:** 16 px. **Nota/procedência:** 13 px. **Legenda/navegação/carimbo:** 12 px. **Rótulos da régua (SVG):** 11–12 px, únicos abaixo de 12 px, sempre com legenda textual equivalente.

## Layout

- Mobile-first, coluna única abaixo de 1024 px, com navegação inferior de 5 itens (Início, Ativo, Plano, Notícias, Mais).
- A partir de 1024 px: sidebar fixa de 248 px e duas colunas (≈1,15 : 1); conteúdo até 1180 px, centralizado.
- Ordem de leitura no celular (Início): veredito → composição → procedência/régua → cenários → contraindicações → aviso.
- Margens laterais: 16 px (< 768), 32 px (768–1439), 64 px (≥ 1440). Sem rolagem horizontal de 320 a 1920 px (verificado em 120 combinações).
- Seções separadas por filete de 1 px, nunca por cartões.
- Espaço: escala de 4 px do Tailwind. Os passos 1–8 deste arquivo (4, 8, 12, 16, 24, 32, 48, 64 px) são as classes `1, 2, 3, 4, 6, 8, 12, 16` (ex.: passo 5 = 24 px = `p-6`).
- Breakpoints do preset: `sm 360`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1440`, `3xl 1920`.

## Elevation & Depth

Plano. Profundidade só em diálogos (`0 8px 24px` com desfoque suave). No escuro, a separação vem de filetes e de um degrau de folha, não de sombra.

## Motion

Só para mudança de estado (cor, fundo, 1 px de elevação no hover do primário): `--motion-fast` 120 ms, `--motion-base` 180 ms, curva `cubic-bezier(.16, 1, .3, 1)`. Com `prefers-reduced-motion: reduce`, transições e animações vão a **0 s** (o estado continua mudando, só sem animação). Nunca animar preço sem dado novo.

## Shapes

Raio 6 px (selects), 10 px (botões, diálogos), pílula só no selo de qualidade do dado. A tarja não tem raio: ela atravessa a tela.

## Components

### Buttons
- Primário: fundo papel, texto tinta, 44 px de altura, raio 10 px; hover sobe 1 px.
- Secundário: contorno `rule-strong`, texto tinta/papel; hover com folha elevada.
- Destrutivo: contorno e texto `loss`, **isolado por 64 px de espaço** e um filete (zona de perigo).

### Cards / Containers
Não há cartões. Linhas de bula com **pontilhado-guia** entre rótulo e valor (`dotted leader`), rótulo com subtítulo de 13 px explicando a base do número.

### Navigation
Barra inferior com ícones Lucide (traço 1,75; 2,25 no ativo) e rótulos de 12 px; sidebar com os mesmos ícones e rótulos completos.

### Tarja (signature)
Faixa full-bleed, título em caixa-alta condensada 15 px + frase de 14 px; `role="status"`.

### Régua do plano (signature)
SVG desenhado na largura real do contêiner; menos rótulos abaixo de 460 px; o preço é um traço de 3 px cuja forma codifica a qualidade do dado; legenda textual sempre presente; `aria-label` com preço e qualidade.

### Estados
- **Vazio:** frase curta em negrito (17 px, caixa normal) + o que vai aparecer ali e quando. Nunca caixa-alta: a pergunta da bula acima já é o título.
- **Erro:** ícone de alerta em tinta (sem cor de estado), problema + o que fazer, `role="alert"`, ação “Verificar de novo”.
- **Sem conexão:** linha tracejada com ícone e o horário do último dado salvo, `role="status"`.
- **Carregando:** esqueleto na largura do texto que vem, contêiner com `aria-busy` e texto para leitor de tela.
- Veredito e tarja são **do plano**: saúde técnica (API, banco) usa estados comuns, nunca veredito nem tarja.

### Seletor de tema
Grupo de rádios nativo (setas trocam, Tab sai): **Escuro** (padrão) · **Claro** · **Automático** (segue o aparelho, termo do iOS). Vale só no aparelho; aplicado antes da primeira pintura.

### Carimbo
Selos de histórico (“Lançado”, “Motivo a identificar”, “CVM”) em caixa-alta condensada, contorno de 1,5 px, leve rotação de −2°. Nada some: estornos e pendências são carimbados.

## Implementação

`packages/ui` (`@bbdc/ui`, ADR-0009): `tokens.css` (cores por tema — fonte de verdade), `styles.css` (preset Tailwind 4: remove a paleta padrão; papéis `type-verdict`, `type-page-title`, `type-question`, `type-tarja`, `type-brand`, `type-caption`, `type-dialog-title`; `gutter-x`/`bleed-x` para margens e tarja de ponta a ponta; base que tematiza seleção, cursor, scrollbar e foco). Componentes: `AppShell`, `Page`, `Section`, `FactList`/`Fact`, `Tarja`, `EmptyState`, `ErrorState`, `OfflineBanner`, `Skeleton`, `Button`, `ThemeSelector`.

## Do's and Don'ts

### Do:
- Responder “O que o plano diz hoje?” antes de qualquer número.
- Mostrar fonte, horário do negócio e qualidade junto de todo preço; “NÃO INFORMADO” quando faltar.
- Usar perguntas da bula como títulos de seção (“De onde vem este preço?”, “E se o preço mudar?”, “Contraindicações”).
- Rotular dados sintéticos e cenários hipotéticos.

### Don't:
- Não usar estética de home broker: números piscando, verde/vermelho gritante, contagens regressivas, urgência.
- Não usar cartões ou bordas laterais coloridas para estado; estado é tarja.
- Não colocar rótulo/kicker acima de títulos nem numerar seções.
- Não usar glifos/emoji como ícones; ícones vêm do Lucide, em SVG.
- Não animar um preço como se tivesse mudado quando a fonte não publicou dado novo.
