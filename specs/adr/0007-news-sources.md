# ADR-0007 — Fontes de notícias do MVP

- **Status:** Proposto
- **Data:** 09/11/2026
- **Base:** [R-05](../research/2026-11-09-r05-news-sources.md)

## Decisão
- **Fonte oficial:** CVM Dados Abertos IPE (ODbL, atualização semanal), filtrando Código CVM 906 (Banco Bradesco S.A.). Importação semanal pelo worker; dedup por `Protocolo_Entrega` + `Versao`; armazenamos metadados e o `Link_Download` oficial.
- **Complemento:** entrada manual de notícia pelo investidor (URL, fonte, data, resumo), rotulada “Manual”.
- **Rejeitados no MVP:** scraping de portais/agregadores, RSS de imprensa sem termos verificados, automação da interface ENET/RAD.
- **Materialidade:** sugerida por regra (categoria + palavras-chave DR-15) e confirmada pelo investidor; só então `REVISAO_EXTRAORDINARIA`.
- **Transparência:** a tela Notícias exibe “Fonte: CVM (dados abertos, atualização semanal)” e a data da última importação.

## Consequências
Eventos materiais podem chegar com dias de atraso pela base aberta; o investidor é orientado a manter alertas do RI por e-mail fora do app. Fetch de URLs fica restrito à allowlist `dados.cvm.gov.br` (anti-SSRF).
