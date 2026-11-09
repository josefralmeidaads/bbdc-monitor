# 015 — Registro de riscos

Escala: Probabilidade (B/M/A) × Impacto (B/M/A). Dono = papel do subagente.

| ID | Risco | P | I | Mitigação | Dono |
|---|---|---|---|---|---|
| RK-01 | Usuário interpretar cotação atrasada como tempo real. | A | A | ADR-0006; selo de idade sempre visível; painel Transparência; textos sem “ao vivo”. | frontend-ui-engineer |
| RK-02 | Alerta disparado com preço inválido, sem timestamp ou fora de ordem. | M | A | Classificador de frescor (TDD); gates DR-10; rejeição de futuro; unique index. | backend-domain-engineer |
| RK-03 | Notificação duplicada (worker duplicado, retry). | M | M | Advisory lock; `dedupKey` único; outbox; `topic` no push. | backend-domain-engineer |
| RK-04 | Provedor gratuito muda termos, cota ou é descontinuado. | M | M | Interface `MarketDataProvider`; COTAHIST oficial; entrada manual. | market-data-engineer |
| RK-05 | Termos da brapi indisponíveis (404) ⇒ incerteza de uso. | M | B | Uso pessoal, sem redistribuição pública; reavaliar ao publicar termos (Q4). | market-data-engineer |
| RK-06 | Exposição pública do dashboard com dados financeiros. | B | A | Auth obrigatória antes de deploy; CSP; HTTPS; sem índice público. | security-reviewer |
| RK-07 | Vazamento de segredo (token brapi, VAPID privada). | B | A | Env do servidor; `.env` no `.gitignore`; scanner de segredos no CI. | devops-engineer |
| RK-08 | Cálculo financeiro com float. | M | A | decimal.js + NUMERIC; lint proibindo `parseFloat` em domínio; testes literais. | backend-domain-engineer |
| RK-09 | Horário da B3 muda (DST EUA), feriados. | A | M | Grade e feriados versionados em config; testes nas duas grades. | market-data-engineer |
| RK-10 | Push não entregue no iOS (permissão, Foco, PWA não instalado). | A | M | Histórico in-app como fonte de verdade; checklist manual; textos honestos. | qa-e2e-engineer |
| RK-11 | Mistura BBDC3 × BBDC3F (H6). | M | M | Campo `market`; posição marcada em BBDC3; verificação R-01. | market-data-engineer |
| RK-12 | Estimular giro diário/ansiedade. | M | M | Default MANTER; limites de push; avaliação por fechamento; linguagem calma. | product-analyst |
| RK-13 | Evento corporativo (desdobramento, provento) distorce P&L. | B | M | Lançamentos `SPLIT`/`DIVIDEND`/`JCP`; proventos fora do P&L bruto. | backend-domain-engineer |
| RK-14 | Baixar/rodar binários de skills de fonte não auditada. | B | M | Aprovação humana; launcher do `impeccable` não executado na Fase 0. | security-reviewer |
