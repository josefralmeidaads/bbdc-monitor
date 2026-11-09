---
version: 1
slug: "prototype-index-html"
primary_target: "prototype/index.html"
related_targets: []
---

# Surface brief — Protótipo BBDC Monitor (ticket 01)

- **Escopo:** protótipo estático navegável das 6 telas (Início/Visão geral, Ativo, Plano e alertas, Notícias, Histórico, Configurações) + painel Transparência da cotação; modo **Operate**.
- **Público e tarefa:** investidor iniciante único, revisão noturna no iPhone após o pregão; em 5 s saber se precisa fazer algo.
- **Conteúdo/prova:** dados sintéticos rotulados derivados das fixtures (COTAHIST 06/11/2026, capturas XP 09/11/2026, cenários DR-19).
- **Restrições:** nada de estética de home broker; sem promessa de tempo real; cor nunca é único indicador; 320–1920 px; tema escuro padrão + claro.
- **Momento memorável:** a tarja que atravessa a tela quando o plano pede revisão, e a régua cujos traços mudam de forma conforme a procedência do preço.
- **Em aberto:** nome definitivo; fonte autohospedada na Fase 2.

## Direction contract

THESIS: A revisão do plano lida como uma bula — perguntas diretas com respostas curtas, contraindicações à vista. Recusa o painel de trading com números gigantes e verde/vermelho gritante.

OWN-WORLD: Fundo tinta-azul-noite com texto papel; filetes finos separam seções como no papel da bula; perguntas em caixa-alta condensada (Archivo, eixo de largura), corpo denso e calmo, algarismos tabulares. Estado mora na **tarja**: faixa horizontal de ponta a ponta, com texto — sem tarja (MANTER), âmbar (AVALIAR), vermelha (REVISAR RISCO), preta com contorno (DADOS INSUFICIENTES). Tema claro = papel de bula.

STORY: O investidor abre, lê a primeira pergunta respondida (“O que o plano diz hoje?”), confere composição e procedência, toca “Entender motivo” e fecha tranquilo — ou, com tarja, sabe o que revisar.

FIRST VIEWPORT: Topo com nome e data da revisão; tarja (se houver); bloco “O que o plano diz hoje?” com rótulo e uma frase; botão primário “Entender motivo”; “Composição” em linhas pontilhadas de bula (posição, custo, não realizado, caixa); “Procedência” com a régua do plano. Navegação inferior padrão.

FORM: Bula brasileira, candidata 7 da lista ordenada (tábua de marés, bandeira tarifária, carimbo de cartório, caderneta de poupança, diário de bordo, placas rodoviárias, bula); seed:9fcfbc33329c9bb7. Raises: estado por forma de linha na régua (de operate-c-emission-line-rail); “nada some, é carimbado” no histórico (de jet-age-ticket-wallet); ações destrutivas isoladas por espaço (de dark-first-developer-console). Competitivo não escolhido: linha de metrô noturna.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
