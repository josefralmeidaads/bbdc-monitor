---
name: JFA · BBDC Monitor — Atlas Finance
description: A leitura de um home broker a serviço de um plano de 3–6 meses; mostra, explica e nunca negocia.
colors:
  ground-night: "#121212"
  sheet-night: "#1b1b1b"
  sheet-night-raised: "#262626"
  ink-night: "#f2f2f2"
  ink-muted-night: "#c2c2c2"
  ink-faint-night: "#9a9a9a"
  rule-night: "#2b2b2b"
  rule-strong-night: "#474747"
  jfa-yellow: "#ffc709"
  on-jfa-yellow: "#1a1300"
  link-night: "#ffd24d"
  gain-night: "#3ddc97"
  loss-night: "#ff7b7b"
  candle-up-night: "#2ebd85"
  candle-down-night: "#f6465d"
  selection-night: "#4d3f0f"
  ground-day: "#f4f4f2"
  sheet-day: "#ffffff"
  sheet-day-raised: "#ececea"
  ink-day: "#141414"
  ink-muted-day: "#474747"
  ink-faint-day: "#5c5c5c"
  rule-day: "#e0e0dc"
  rule-strong-day: "#b8b8b3"
  link-day: "#855a00"
  gain-day: "#0a6e44"
  loss-day: "#b8232b"
  candle-up-day: "#0b8f5e"
  candle-down-day: "#d6334a"
  selection-day: "#ffefb8"
  tarja-ambar-night: "#e8a614"
  tarja-ambar-day: "#f2b01e"
  on-tarja-ambar: "#1a1300"
  tarja-vermelha-night: "#c4302b"
  tarja-vermelha-day: "#b71c1c"
  on-tarja-vermelha: "#ffffff"
  tarja-preta-night: "#000000"
  tarja-preta-day: "#141414"
  bradesco-red: "#e5173f"
typography:
  verdict:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "clamp(40px, 11vw, 64px)"
    fontWeight: 800
    lineHeight: 0.95
    letterSpacing: "-0.01em"
  page-title:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 700
    lineHeight: 1.15
  question:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "18px"
    fontWeight: 750
    lineHeight: 1.2
    letterSpacing: "0.05em"
  dialog-title:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1.2
  answer:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
  body:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.5
  tarja:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "0.03em"
  brand:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 700
    letterSpacing: "0.04em"
  detail:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.4
  note:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  caption:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.3
  chart-axis:
    fontFamily: "Archivo Variable, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 600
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
  "6": "24px"
  "8": "32px"
  "12": "48px"
  "16": "64px"
components:
  button-primary:
    backgroundColor: "{colors.jfa-yellow}"
    textColor: "{colors.on-jfa-yellow}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "44px"
  button-secondary:
    textColor: "{colors.ink-night}"
    rounded: "{rounded.md}"
    padding: "0 24px"
    height: "44px"
  brand-seal:
    backgroundColor: "{colors.jfa-yellow}"
    textColor: "{colors.on-jfa-yellow}"
    rounded: "{rounded.md}"
    height: "28px"
    padding: "0 6px"
  chart-chip:
    backgroundColor: "{colors.sheet-night}"
    textColor: "{colors.ink-muted-night}"
    rounded: "{rounded.md}"
    height: "44px"
    padding: "0 10px"
  chart-chip-on:
    backgroundColor: "{colors.sheet-night-raised}"
    textColor: "{colors.ink-night}"
    rounded: "{rounded.md}"
    height: "44px"
  position-pill:
    backgroundColor: "{colors.ink-night}"
    textColor: "{colors.sheet-night}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
  quality-seal:
    textColor: "{colors.ink-muted-night}"
    rounded: "{rounded.pill}"
    padding: "0 8px"
  tarja-ambar:
    backgroundColor: "{colors.tarja-ambar-night}"
    textColor: "{colors.on-tarja-ambar}"
    padding: "12px 16px"
  tarja-vermelha:
    backgroundColor: "{colors.tarja-vermelha-night}"
    textColor: "{colors.on-tarja-vermelha}"
    padding: "12px 16px"
  tarja-preta:
    backgroundColor: "{colors.tarja-preta-night}"
    textColor: "{colors.ink-night}"
    padding: "12px 16px"
  bottom-nav:
    backgroundColor: "{colors.sheet-night}"
    textColor: "{colors.ink-muted-night}"
    height: "64px"
---

# Design System: JFA · BBDC Monitor

> Documento regenerado em 10/11/2026 (`/impeccable document`, modo scan) a partir do código: `packages/ui/src/tokens.css` (fonte de verdade das cores), `packages/ui/src/styles.css`, componentes de `packages/ui` e `apps/web`, capturas em `specs/evidence/17-tela-do-ativo/` e decisões do GLOSSARY e dos ADRs 0009/0011. Só documenta; não muda nada. Itens **planejados** estão marcados como tal.

## Overview

**Creative North Star: "O Home Broker do Plano"**

O app tem a leitura de um home broker — fundo escuro, verde e vermelho dos candles, gráfico com etiquetas no eixo, painéis com cantos suaves — porque é assim que o investidor confere o preço no dia a dia (decisão de 10/11/2026: estilo do Home Broker da XP, com a marca JFA). A diferença está no que ele faz com isso: tudo existe para responder “o que o plano diz hoje?”. O app mostra, explica e **nunca negocia**; na maioria dos dias a resposta é não fazer nada.

Duas gramáticas convivem. **Início, Plano e Configurações** são lidas como uma bula: o título de cada seção é uma pergunta (“O que o plano diz hoje?”, “O sistema está funcionando?”), as linhas são rótulo · pontilhado · valor, e o estado do plano é uma tarja que atravessa a tela. **Ativo BBDC3** é um painel de home broker: barra de ferramentas, gráfico de candles, tabela de dados — com fonte, horário do negócio e idade sempre visíveis.

Calma por padrão: nada pisca sem negócio novo, não há contagem regressiva nem alarme, e nenhum controle parece executar uma ordem.

**Key Characteristics:**
- Paleta de home broker nos dois temas (escuro e claro), amarelo JFA como única cor de marca.
- Uma família tipográfica (Archivo variável, eixo de largura), algarismos tabulares em tudo.
- Procedência ao lado de todo preço; “ao vivo/tempo real” nunca aparece.
- Plano no topo; números depois; `MANTER` é o padrão.
- Tema **Automático** por padrão (segue o aparelho; sem tema do aparelho, escuro das 18h às 6h).

## Colors

Paleta de home broker em dois temas, com um único acento de marca (o amarelo JFA) e o verde/vermelho reservados a ganho/perda e candles. Fonte de verdade: `packages/ui/src/tokens.css`; o `pnpm test` (`tokens.test.ts`) exige contraste AA em todos os pares e paridade entre os temas.

### Primary
- **Amarelo JFA** (#ffc709, `--primary`, igual nos dois temas): selo “JFA”, botão primário, item de destaque. Texto sobre ele: **Tinta JFA** (#1a1300, `--on-primary`).
- **Âmbar de link** (#ffd24d escuro / #855a00 claro, `--link`): links, linha tracejada do custo médio no gráfico, linha/área do gráfico nos tipos linha e área, anel de foco (`--focus`).

### Secondary — ganho e perda
- **Verde de ganho** (#3ddc97 / #0a6e44, `--gain`) e **Vermelho de perda** (#ff7b7b / #b8232b, `--loss`): texto de resultado, badges “Alta/Queda”, chip da carteira e etiqueta da linha da posição.
- **Candle verde** (#2ebd85 / #0b8f5e, `--chart-up`) e **Candle vermelho** (#f6465d / #d6334a, `--chart-down`): corpos e pavios dos candles, barras de volume (35% de opacidade), linha e etiqueta do último preço.

### Tertiary — tarjas do plano
- **Âmbar** (#e8a614 / #f2b01e), **Vermelha** (#c4302b / #b71c1c), **Preta** (#000000 / #141414), com textos próprios (`--on-ambar`, `--on-vermelha`, `--on-preta`).

### Neutral
- **Chão** (#121212 / #f4f4f2, `--ground`): fundo da página; também o `theme-color` do PWA.
- **Folha** (#1b1b1b / #ffffff, `--sheet`) e **Folha elevada** (#262626 / #ececea, `--sheet-2`): painéis, barra de ferramentas, cabeçalho da tabela, hover.
- **Tinta** (#f2f2f2 / #141414), **Tinta média** (#c2c2c2 / #474747), **Tinta clara** (#9a9a9a / #5c5c5c): texto principal, secundário e procedência.
- **Filete** (#2b2b2b / #e0e0dc) e **Filete forte** (#474747 / #b8b8b3): bordas, separadores, grade do gráfico, etiqueta cinza do cursor.
- **Vermelho Bradesco** (#e5173f): só no círculo da logo do emissor (`apps/web/public/logos/bbdc.svg`); não é token de interface.

### Named Rules
**A Regra do Sinal.** Ganho e perda levam sinal (+/−), ícone de tendência e palavra para leitor de tela; a cor só reforça. Dado desatualizado tira a cor dos deltas. Exceção decidida pelo investidor: o chip da linha da posição mostra o valor positivo sem “+” (“R$ 4,00”), como o Home Broker; o nome acessível do gráfico mantém o sinal.

**A Regra do Amarelo Único.** O amarelo JFA é a única cor de marca; verde e vermelho nunca viram decoração.

## Typography

**Família única:** Archivo Variable (`@fontsource-variable/archivo`, autohospedada, eixos de peso e largura 62–125%), com `system-ui` de reserva. Nada de fonte de terceiros em runtime (CSP). Algarismos tabulares em todo número.

**Character:** grotesca condensável — estreita e pesada no veredito e nas perguntas, normal no corpo; dá o ar de painel financeiro sem fonte de terminal.

### Hierarchy
- **Veredito** (800, `clamp(40px, 11vw, 64px)`, 0,95, largura 62%, caixa-alta): o rótulo do plano (MANTER, AVALIAR COMPRA…).
- **Título de página** (700, 30 px, 1,15, largura 80%): “Ativo BBDC3”.
- **Pergunta da bula** (750, 18 px, 1,2, largura 72%, caixa-alta, 0,05em): título de seção; nunca há rótulo acima dele.
- **Título de diálogo** (700, 22 px). **Tarja** (700, 15 px, largura 78%, caixa-alta) + detalhe de 14 px.
- **Marca** (700, 15 px, largura 75%, caixa-alta, 0,04em): “BBDC MONITOR” ao lado do selo.
- **Resposta** 17 px · **Corpo** 16 px · **Detalhe** 14 px (OHLCV, badges, procedência) · **Nota** 13 px (tabela, chips) · **Legenda** 12 px (600, largura 85%; navegação, carimbo de fonte).
- **Eixo do gráfico** (600, 12 px, a mesma família): preços com 2 casas (“13,42”, como o Home Broker e o MT5; ticket 42), hora “09/11 17:40”.

## Layout

- Mobile-first: coluna única abaixo de 1024 px, barra inferior fixa de 64 px (`--nav-h`) com 5 itens (Início, Posição, Ativo, Plano, Mais; Notícias, Histórico e Configurações em “Mais”). A partir de 1024 px: barra lateral fixa de 248 px (`--sidebar-w`); conteúdo até 1180 px (`--content-max`), centralizado.
- Margens laterais (`gutter-x`): 16 px (< 768), 32 px (768–1439), 64 px (≥ 1440). Sem rolagem horizontal de 320 a 1920 px (E2E).
- Espaço na escala de 4 px do Tailwind (4, 8, 12, 16, 24, 32, 48, 64 px).
- Breakpoints do preset: `sm 360`, `md 768`, `lg 1024`, `xl 1280`, `2xl 1440`, `3xl 1920`.
- **Início/Plano (bula):** seções empilhadas separadas por filete; ordem no celular: veredito → posição → caixa → saúde do sistema.
- **Ativo (painel):** barra de ferramentas (ticker com logo, preço, variação, procedência, OHLCV; tipo de gráfico, custo médio, tempo do candle) colada ao gráfico (`h-[min(64vh,560px)]`, mín. 320 px); abaixo, carimbo da fonte, “Como ler este gráfico” e a tabela de dados, ambos recolhíveis.

## Elevation & Depth

Plano. A profundidade vem de degraus de folha (chão → folha → folha elevada) e de filetes de 1 px, não de sombra. Única sombra: diálogos (`--shadow-dialog`: `0 8px 24px` com 35% no escuro, 12% no claro). O botão primário sobe 1 px no hover.

## Shapes

Raios do preset (o padrão do Tailwind é zerado): `xs` 4 px, `sm` 6 px (selects), `md` 10 px (botões, chips do gráfico, selo JFA, painel do gráfico), `pill` (selo de qualidade/fonte, badges, pílula do resultado). A tarja não tem raio: atravessa a tela. Etiquetas do eixo do gráfico: retângulo de 18 px com **ponta** apontando para o gráfico e cantos de 3 px.

**Pendência conhecida:** o `DataTable` usa `rounded-lg`, que não existe no preset; hoje o painel da tabela sai com **cantos retos** (o pedido era 8 px). Corrigir no código, não neste documento.

## Components

**Padrão (ticket 37, ADR-0009):** componentes do `@bbdc/ui` no padrão **shadcn/ui** — `cva` para variantes, `cn()` para juntar classes, primitivos do **Radix** (`radix-ui`) para menu, popover e separador — sempre com os tokens Atlas/JFA. As telas só montam esses componentes; Tailwind no app é layout.

### Buttons
- **Forma:** raio `md` (10 px), altura mínima 44 px, padding horizontal 24 px, peso 600. `Button` aceita `asChild` (um `<Link>` com cara de botão).
- **Primário:** fundo amarelo JFA, texto `--on-primary`; hover sobe 1 px.
- **Secundário:** contorno `--rule-strong`, fundo transparente; hover com folha elevada.
- **Suave** (`soft`): amarelo a 15% com texto `--link`; ação de apoio ao lado da primária (“Detalhes”).
- **Fantasma** (`ghost`, “Ordenar”) e **folha** (`surface`, voltar redondo); tamanhos `default`, `compact` (16 px de padding, 14 px de texto) e `icon` (44 × 44, redondo, exige `aria-label`).
- Destrutivo ainda não existe (virá isolado, com zona de perigo).

### Chips e seletores do gráfico
- **Tipo de gráfico** (candle, linha, área, barras): grupo de rádios com ícone Lucide, 44 × 44 px, borda `--rule`; selecionado com `--sheet-2` e borda `--ink-3`; setas trocam.
- **Custo médio:** botão alternável (`aria-pressed`) com traço amarelo tracejado e o valor.
- **Tempo do candle:** `select` nativo (1 min, 5 min, 15 min, 1 hora, Diário).

### Badges
- Pílula com borda e fundo do tom em baixa opacidade (`gain`/`loss` 30% na borda, 10% no fundo; neutro com folha elevada) + ícone Lucide + palavra (“Alta”, “Queda”, “Estável”). Usados na coluna “Candle” da tabela.

### Containers
- **Seção da bula** (`Section`): pergunta + conteúdo, separadas por filete; sem cartão.
- **Linha de bula** (`Fact`/`FactList`): rótulo · pontilhado-guia · valor, com subtítulo de 13 px explicando a base do número.
- **Painel do Ativo:** folha com borda `--rule`, raio `md`; barra de ferramentas e gráfico formam um bloco só.
- **DataTable** (`packages/ui`): painel com cabeçalho (título + fonte), cabeçalho de colunas em folha elevada a 60%, linhas com separador `--rule` a 50% e hover suave em folha elevada a 50%, colunas ordenáveis (`aria-sort`, ícone de setas), rodapé “1–20 de N candles” com linhas por página (20/50/100) e anterior/próxima de 44 px. Montada só quando aberta.

- **Card** (`Card` + `CardHeader/Title/Eyebrow/Description/Content/Footer`): folha `--sheet`, borda `--rule`, raio `md`, 16 px de padding. Rodapé em duas colunas para os botões.
- **StatList/StatItem:** lista rótulo → valor compacta (sem pontilhado). `layout="value-first"` põe o valor antes do rótulo (“+R$ 22,40 (+4,41%) Resultado total”); no HTML o `dt` vem sempre antes do `dd`.
- **InfoTip:** ícone (i) de 16 px com área de toque de 44 px que abre um **Popover** (toque, clique ou Enter; nunca tooltip de hover).
- **DropdownMenu:** menu do Radix com itens de 44 px e marca de seleção (“Ordenar”); não-modal por causa da CSP; abre dentro do `<main>`.

### Tela Posição (ticket 36)
Compacta, no formato do cartão “Carteira” do app da corretora, com a marca JFA. Cabeçalho compacto (voltar redondo + título de 22 px). Ordem pedida pelo investidor: **Conselheiro JFA** (card) → **Total em Bolsa de Valores** (`type-figure`, 30–40 px) com resultado total e do dia (valor antes do rótulo, sinal + ícone + palavra), procedência e **Valor aplicado** após um separador → **Meus ativos (N)** + “Ordenar” → cartões do ativo (logo 40 px, ticker, emissor em caixa alta, 5 linhas, **Detalhes** suave + **Ver no gráfico** primário; nunca “Negociar”). ≥ 1280 px: Conselheiro e resumo numa coluna de 300–380 px à esquerda e cartões em grade à direita.

### Navigation
- Barra inferior do celular: Início · Posição · Ativo · Plano · Mais (Notícias, Histórico e Configurações ficam em “Mais”).
- Barra lateral (desktop) e barra inferior (celular) com ícones Lucide (traço 1,75; 2,25 no ativo) e rótulos de 12 px; item ativo com folha elevada e negrito. Selo **JFA** (quadrado amarelo de 28 px, raio 10 px, letras pretas) + “BBDC MONITOR” na barra lateral e na barra superior do celular.

### Gráfico de preço (signature)
`lightweight-charts@5.2.1` (ADR-0011), barras de 1 min do MT5.
- **Cabeçalho:** sem cursor, o **dia** — `Dia 10/11 · Fech. ant. 13,42 · Abr 13,48 · Máx 13,63 · Mín 13,18 · Fch 13,31` (“Fch” só com o pregão encerrado; antes “Atual”); com o cursor, o candle (com Vol). Abaixo do gráfico, seção **“Como foi o dia de BBDC3?”** (`StatList`) na ordem do app da corretora.
- **Candles:** corpos cheios `--chart-up`/`--chart-down`, sem borda; **doji (abertura = fechamento) em traço neutro `--ink-2`**, como o traço branco/cinza do Home Broker; volume embaixo (14% da altura, 35% de opacidade), doji também neutro.
- **Eixo:** preço com 2 casas à direita (ticket 42); dia “10/11” e hora no eixo de tempo; grade horizontal em `--rule`.
- **Cursor:** linhas sólidas (horizontal `--ink-2`, vertical `--ink-3`); etiqueta de preço **cinza com ponta** (`--rule-strong`, texto `--ink`); etiqueta de hora escura “10/11 11:23”.
- **Último preço (ticket 43, como a XP):** etiqueta com **caixa verde-escura fixa** (`--gain` misturado 25% ao fundo escuro das etiquetas; igual em alta, queda e estável) e preço em texto claro (contraste ≥ 4,5); **seta da ponta e linha tracejada** na direção do último negócio pela regra do **tick zero** (ticket 41): corpo decide; doji compara com o fechamento anterior; no mesmo preço, herda a última direção que mudou. Sem nenhuma mudança: seta cinza `--ink-2`. Linha/área: etiqueta na cor da série. O build minifica o CSS (`#fff`): as cores do canvas leem `#rgb` e `#rrggbb`.
- **Linha da posição:** tracejada verde no fechamento anterior; etiqueta do eixo verde-escura com letras verdes e ponta; à esquerda, chip **“40 C”** com ícone de carteira (mesmo verde-escuro) + pílula clara com o resultado do dia. **Sem o “×” de zerar**: o app não negocia.
- **Custo médio:** linha amarela tracejada com título; entra na escala só pelo botão.
- **Logo do emissor** (`AssetLogo`): círculo vermelho Bradesco com o símbolo em branco, 18–20 px, decorativo (`alt=""`), ao lado do ticker.
- Leitura acessível: `role="img"` com resumo em texto (candles, último preço, posição e resultado do dia) e a mesma informação na tabela.

### Estados
- **Vazio:** frase curta em negrito (17 px, caixa normal) + o que vai aparecer ali e quando.
- **Erro:** ícone de alerta em tinta (sem cor de estado), problema + o que fazer, `role="alert"`, ação “Tentar de novo”.
- **Sem conexão:** linha tracejada com ícone e o horário do último dado salvo, `role="status"`.
- **Carregando:** esqueleto na largura do texto que vem, contêiner com `aria-busy` e texto para leitor de tela.
- **Número-resposta:** `type-figure` (30–40 px, peso 700, largura 90%, tabular): só o total da Posição.
- **Procedência:** selo em pílula com a fonte (“MT5 · corretora”) e “negócio hh:mm:ss · há N s · atrasado” (qualidade pela regra da spec 040).
- Veredito e tarja são **do plano**: saúde técnica usa estados comuns, nunca veredito nem tarja.

### Tarja
Faixa de ponta a ponta (`bleed-x`), título em caixa-alta condensada de 15 px + frase de 14 px; `role="status"`. Tons âmbar, vermelha e preta (dados insuficientes).

### Seletor de tema
Grupo de rádios nativo: **Escuro** · **Claro** · **Automático** (**padrão**; segue o aparelho e, sem tema do aparelho, escuro das 18h às 6h). Vale só no aparelho; aplicado antes da primeira pintura (`theme-boot.js`).

### Planejados (ainda não implementados — não usar como referência visual)
- **Régua do plano** (ticket 16): faixas do plano sobre o preço.
- **Carimbo** de histórico (“Lançado”, “Motivo a identificar”), tickets 11/12.
- Painel **Transparência da cotação** (ticket 07).

## Do's and Don'ts

### Do:
- **Do** responder “o que o plano diz hoje?” antes de qualquer número; `MANTER` é a resposta padrão.
- **Do** mostrar fonte, horário do negócio, idade e qualidade junto de todo preço; “NÃO INFORMADO” quando faltar.
- **Do** usar o visual de home broker no Ativo (painel, candles, etiquetas com ponta, cores de `tokens.css`) e a gramática da bula no Início e no Plano.
- **Do** tirar as cores só de `tokens.css` (e do mapeamento `@theme` em `styles.css`); o canvas lê os mesmos tokens.
- **Do** usar ícones do Lucide, em SVG, com palavra ao lado quando indicam estado.
- **Do** rotular dados sintéticos e cenários hipotéticos.

### Don't:
- **Don't** piscar ou animar um preço quando a fonte não publicou negócio novo (consulta de 2 s não é negócio novo).
- **Don't** criar botões ou chips que pareçam ordens: nada de C/V, “zerar”, “×” de encerrar posição, “Comprar”.
- **Don't** usar urgência: contagem regressiva, alarme, linguagem de pressa.
- **Don't** usar o logotipo, o nome ou a fonte da XP; a logo do Bradesco só identifica o ativo.
- **Don't** rotular qualquer dado como “ao vivo” ou “tempo real” sem contrato e medição.
- **Don't** usar glifos Unicode ou emoji no lugar de ícones (▲▼ inclusive).
- **Don't** pôr rótulo/kicker acima dos títulos nem numerar seções.
