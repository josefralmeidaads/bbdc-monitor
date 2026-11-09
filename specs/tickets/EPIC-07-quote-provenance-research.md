# EPIC-07 — Quote provenance research (investigação XP)

Objetivo: transformar a [investigação](../research/xp-quote-latency-investigation.md) em evidência verificável, sem tocar na conta XP. Requisitos: briefing §11; ADR-0006.

## 02 · COTAHIST 06/11, grade B3 oficial e horário de publicação (R-01 / R-06) — P0 · 2 pts
**Entrega:** nota de pesquisa com (a) fechamento oficial de BBDC3 (lote) e BBDC3F (fracionário) em 06/11/2026 a partir do arquivo público da B3, (b) códigos de mercado confirmados no layout oficial, (c) grade horária e feriados confirmados no ofício/página oficial, (d) horário em que o arquivo diário fica disponível.
**Bloqueado por:** nenhum.
**CA:**
- [ ] Hipótese H6 marcada como confirmada, refutada ou inconclusiva, com evidência.
- [ ] Fonte (URL, data de acesso, trecho curto) para cada fato.

## 03 · Fonte de notícias com uso permitido (R-05) — P1 · 2 pts
**Entrega:** matriz de fontes (ex.: fatos relevantes da CVM, RI do Bradesco, comunicados da B3, RSS de veículos) com termos, formato, frequência e custo; recomendação para o MVP.
**Bloqueado por:** nenhum. **CA:** [ ] Nenhuma fonte com scraping proibido ou paywall contornado.

## 25 · Experimento de observação manual + cotação manual (R-02) — P2 · 3 pts
**Entrega:** tela para registrar observações (template CSV), cotação manual rotulada “Manual” e exportação; análise após 10 pregões.
**Bloqueado por:** 07.
**CA:** [ ] Nenhuma automação na conta XP. [ ] Relatório honesto (incertezas, vieses, inconclusivo se for o caso).

## 27 · Benchmark fetch × SSE × WebSocket (R-04) — P2 · 3 pts
**Entrega:** relatório com os mesmos snapshots sintéticos: p50/p95, banda, memória, CPU, reconexão, background, iOS, complexidade.
**Bloqueado por:** 07. **CA:** [ ] ADR-0003 confirmado ou revisado com os números.
