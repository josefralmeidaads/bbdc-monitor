# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

React + Vite como PWA (decisão do briefing, ADR-0001). O protótipo do ticket 01 é HTML/CSS estático, descartável, só para validar UX antes do código.

## Users

Um único investidor pessoa física, iniciante, que acompanha uma posição de 40 ações BBDC3 (compradas no fracionário BBDC3F) dentro de um orçamento de R$ 1.000. Cena principal confirmada: abre o app no iPhone (PWA instalado), à noite, depois do fechamento do pregão, para a revisão diária; revisão mais completa às sextas; também usa no desktop.

## Product Purpose

Ajudar o investidor a **seguir o próprio plano de 3–6 meses com calma**: mostrar a posição com custo real (R$ 508,40; R$ 12,71 por ação), P&L bruto não realizado, saldo não aplicado (R$ 491,60), e dizer em linguagem simples se o plano pede alguma revisão. Sucesso confirmado: **em 5 segundos o investidor sabe se precisa fazer algo** — o rótulo do plano (padrão `MANTER`) e o motivo vêm antes dos números.

## Positioning

Diferente do home broker, o app não existe para negociar: ele é a memória do plano e o fiscal da qualidade do dado. Cada preço mostra fonte, horário do negócio e idade; nada é rotulado “ao vivo” sem prova. Rótulos são triagem (`MANTER`, `AVALIAR_COMPRA`, `AVALIAR_VENDA`, `REVISAR_RISCO`, `DADOS_INSUFICIENTES`), nunca ordens.

## Operating Context

Revisão diária pós-pregão (B3 negocia 10h–17h55, call até 18h, grade de 03/11/2026) e semanal às sextas; operações reais são feitas manualmente pelo investidor na XP e lançadas no app; cotações gratuitas atrasadas (~30 min) e fechamento oficial da B3 (COTAHIST); notícias oficiais da CVM (semanal). Uso pessoal, privado, single-user.

## Capabilities and Constraints

- Telas: Visão geral, Ativo BBDC3, Plano e alertas, Notícias, Histórico da carteira, Configurações, painel “Transparência da cotação”.
- Nunca: credenciais XP, ordens automáticas, scraping, promessa de tempo real, som customizado em background.
- Push só para eventos materiais, com horário silencioso 21h–8h; conteúdo genérico na tela bloqueada.
- Em aberto: nome definitivo (provisório “BBDC Monitor”), identidade visual (definida na rodada de direções do ticket 01).

## Brand Commitments

Nome provisório “BBDC Monitor”; design system provisório “Atlas Finance” (nome, não estética). Nenhum logotipo, marca ou tela da XP ou do Bradesco pode ser copiado. Linguagem em pt-BR, calma, sem jargão de trader.

## Evidence on Hand

- Capturas da XP de 09/11/2026 transcritas em `specs/research/fixtures/xp-screens-2026-11-09.json` (sem dados pessoais).
- Fechamento oficial B3 de 06/11/2026 em `specs/research/fixtures/cotahist-2026-11-06-bbdc.json`.
- Tabela de cenários conferida (DR-19) em `specs/030-domain-and-financial-rules.md`.
- Não existem: depoimentos, clientes, preços, benchmarks — não inventar.

## Product Principles

1. **O plano fala primeiro:** a pergunta “preciso fazer algo?” é respondida antes de qualquer número.
2. **Todo número tem procedência:** fonte, horário e idade sempre visíveis; ausência é dita, nunca disfarçada.
3. **Calma por padrão:** nada de urgência, piscadas ou estética de trading; o investidor confirmou que parecer home broker seria errado.
4. **Decisão humana:** o app sugere revisões explicadas; quem decide e executa é o investidor, fora do app.
5. **História imutável:** lançamentos e versões do plano são auditáveis.

## Accessibility & Inclusion

WCAG 2.2 AA; cor nunca é o único indicador (sinal, ícone e texto); alvos ≥ 44 px; leitor de tela com valores monetários por extenso; `prefers-reduced-motion`; uso em 320 px.
