# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite como PWA (decisão do briefing, ADR-0001); Fastify + TypeORM/PostgreSQL na API e no worker; cotações do MetaTrader 5 da corretora por uma ponte local só de leitura (ADR-0010). O protótipo do ticket 01 foi HTML/CSS estático, descartável.

## Users

Um único investidor pessoa física, iniciante, que acompanha uma posição de 40 ações BBDC3 (compradas no fracionário BBDC3F) dentro de um orçamento de R$ 1.000. Cenas confirmadas: no desktop durante o pregão, comparando com o Home Broker da XP; no iPhone (navegador ou PWA, pelo Tailscale) à noite, depois do fechamento, para a revisão diária; revisão mais completa às sextas.

## Product Purpose

Ajudar o investidor a **seguir o próprio plano de 3–6 meses com calma**: mostrar a posição com custo real (R$ 508,40; R$ 12,71 por ação, nunca o preço médio R$ 12,65 da XP), resultado bruto não realizado, saldo não aplicado reconciliado (R$ 486,56; −R$ 5,04 sobre os R$ 491,60 matemáticos, motivo a identificar), e dizer em linguagem simples se o plano pede alguma revisão. O plano: revisão de risco em R$ 12,40 / 12,00 / 11,50; compra adicional de até 20 ações só com recuperação confirmada (dois fechamentos ≥ R$ 13,40); avaliar realização entre R$ 14 e R$ 18; R$ 18–20 é cenário hipotético. Sucesso confirmado: **em 5 segundos o investidor sabe se precisa fazer algo** — e, na maior parte dos dias, a resposta certa é **não fazer nada** (`MANTER`). O rótulo do plano e o motivo vêm antes dos números.

## Positioning

O app tem a leitura de um home broker (decisão do investidor de 10/11/2026: gráfico, cores e etiquetas no estilo do Home Broker da XP), mas não existe para negociar: ele é a memória do plano e o fiscal da qualidade do dado. Cada preço mostra fonte, horário do negócio e idade; nada é rotulado “ao vivo” sem prova. Rótulos são triagem (`MANTER`, `AVALIAR_COMPRA`, `AVALIAR_VENDA`, `REVISAR_RISCO`, `DADOS_INSUFICIENTES`), nunca ordens; “mercado fechado” é status do mercado, não rótulo.

## Operating Context

Acompanhamento no pregão (B3 negocia 10h–17h55, call até 18h, grade de 03/11/2026) e revisão diária pós-pregão; semanal às sextas. Operações reais são feitas manualmente pelo investidor na XP e lançadas no app. Cotação e barras de 1 min do MetaTrader 5 da corretora, lidas a cada 2 s no pregão (consulta de 2 s não é negócio novo); fechamento oficial da B3 (COTAHIST); notícias oficiais da CVM (semanal). Uso pessoal, privado, single-user.

## Capabilities and Constraints

- Telas: Início, **Posição** (carteira compacta no formato do app da corretora: Conselheiro → Total em Bolsa → Meus ativos), Ativo BBDC3, Plano e alertas, Notícias, Histórico, Configurações (no celular a barra é Início · Posição · Ativo · Plano · Mais; Notícias, Histórico e Configurações ficam em “Mais”); painel “Transparência da cotação” planejado (ticket 07).
- Nunca: credenciais XP no app, ordens automáticas ou qualquer controle de compra/venda, scraping, promessa de tempo real, som customizado em background.
- Push só para eventos materiais, com horário silencioso 21h–8h; conteúdo genérico na tela bloqueada.
- Login single-user com senha (ticket 19, ADR-0012); o celular acessa pelo Tailscale (só o tailnet do investidor, HTTPS :8443), servido pelo build com CSP estrita.

## Brand Commitments

Marca do investidor **JFA**: selo amarelo “JFA” + “BBDC Monitor” no menu, aba “<tela> · JFA · BBDC Monitor”, favicon e ícones do PWA com o selo. Paleta e formato inspirados no Home Broker da XP, **nunca** o logotipo, o nome ou a fonte da XP. A logo do Bradesco aparece só para identificar o ativo (símbolo do Wikimedia Commons, domínio público, marca registrada do Banco Bradesco S.A.). Design system provisório “Atlas Finance” (nome, não estética). Linguagem em pt-BR, calma, sem jargão de trader.

## Evidence on Hand

- Capturas da XP de 09/11/2026 transcritas em `specs/research/fixtures/xp-screens-2026-11-09.json` (sem dados pessoais); prints do Home Broker de 10/11/2026 usados como referência do gráfico (não versionados).
- Fechamento oficial B3 de 06/11/2026 em `specs/research/fixtures/cotahist-2026-11-06-bbdc.json`.
- Tabela de cenários conferida (DR-19) em `specs/030-domain-and-financial-rules.md`.
- Evidências sanitizadas da tela do ativo em `specs/evidence/17-tela-do-ativo/`.
- Não existem: depoimentos, clientes, preços, benchmarks — não inventar.

## Product Principles

1. **O plano fala primeiro:** a pergunta “preciso fazer algo?” é respondida antes de qualquer número; `MANTER` é a resposta padrão e o app pode e deve se abster.
2. **Todo número tem procedência:** fonte, horário do negócio e idade sempre visíveis; ausência é dita, nunca disfarçada.
3. **Calma por padrão:** visual de home broker, sem urgência — nada de preço piscando sem negócio novo, contagens regressivas ou alarmes.
4. **Decisão humana:** o app sugere revisões explicadas; quem decide e executa é o investidor, na XP, fora do app.
5. **História imutável:** lançamentos e versões do plano são auditáveis.
6. **Confiabilidade antes de quantidade:** melhorar o que existe com testes e evidência vale mais do que acrescentar funcionalidades.

## Accessibility & Inclusion

WCAG 2.2 AA; cor nunca é o único indicador (sinal, ícone e texto); alvos ≥ 44 px; leitor de tela com valores monetários por extenso; `prefers-reduced-motion`; uso em 320 px. Auditoria em emulação de celular não substitui teste em iPhone físico.
