# R-05 — Fontes de notícias com uso permitido (ticket 03)

- **Data:** 09/11/2026 · **Ticket:** [03](../tickets/issues/03-fonte-de-noticias-com-uso-permitido.md) · **Decisão:** [ADR-0007](../adr/0007-news-sources.md)

## Objetivo
Encontrar fontes para RF-09 (notícias com fonte, data, link e motivo) e DR-15 (revisão extraordinária por evento material: inadimplência, provisões, resultados, governança, regulação, guidance) **sem scraping proibido nem paywall contornado**.

## Matriz

| Fonte | Natureza | Acesso | Licença/termos | Frescor | Cobertura Bradesco | Veredito |
|---|---|---|---|---|---|---|
| **CVM — Dados Abertos IPE** ([dataset](https://dados.cvm.gov.br/dataset/cia_aberta-doc-ipe)) | Oficial (regulador) | ZIP anual com CSV `;` (`ipe_cia_aberta_AAAA.csv`) | “Licença Aberta para Bases de Dados (ODbL) do Open Data Commons” (FATO-DOC) | “Periodicidade de atualização: Semanal” (FATO-DOC); arquivo de 2026 com data interna 08/11/2026 07h00 e última entrega 07/11/2026 (OBS) | **Sim**: CNPJ 60.746.948/0001-12, Código CVM 906; 189 documentos em 2026, sendo 8 “Fato Relevante” e 23 “Comunicado ao Mercado” (OBS, contagem própria) | ✅ **Fonte primária do MVP** |
| CVM — ENET/RAD (consulta web) | Oficial | Interface web; links `frmDownloadDocumento` presentes no IPE | Uso do site; sem API documentada para consulta automatizada | Quase imediato | Sim | ⚠️ Usar **somente** os links de download já vindos do IPE; não automatizar consultas na interface |
| RI Bradesco (banco.bradesco/ri) | Oficial (companhia) | Site; RSS/alerta por e-mail **não confirmados** | Termos do site não avaliados | Imediato | Sim | 🔶 Link manual (“abrir RI”) + cadastro de alerta por e-mail pelo próprio investidor, fora do app |
| B3 — comunicados/“Plantão” | Oficial (bolsa) | Site | Não avaliado | Imediato | Sim | 🔶 Reavaliar se houver feed oficial documentado |
| Veículos de imprensa (InfoMoney, Valor etc.) | Jornalismo | RSS/site | Termos variados; paywall em alguns | Imediato | Sim | ❌ Fora do MVP (termos não verificados) |
| Agregadores (Investidor10, Acionista etc.) | Terceiros | Site | Termos não verificados | Variável | Sim | ❌ Fora do MVP (scraping) |
| **Entrada manual** | Usuário | Formulário no app (URL + fonte + data + resumo) | — | Imediato | Qualquer | ✅ **Complemento do MVP** |

## Achados verificados
- Colunas do CSV (FATO-DOC + OBS): `CNPJ_Companhia, Nome_Companhia, Codigo_CVM, Data_Referencia, Categoria, Tipo, Especie, Assunto, Data_Entrega, Tipo_Apresentacao, Protocolo_Entrega, Versao, Link_Download`.
- Chave de deduplicação natural: `Protocolo_Entrega` + `Versao` (reapresentações geram nova versão).
- Exemplos recentes (OBS): 22/10/2026 “Fato Relevante — Renovação do Programa de Recompra…”; 22/10/2026 “Comunicado ao Mercado — Bradesco 3T26 – Apresentação Resultados”; 08/10/2026 “Fato Relevante — Homologação do Aumento de Capital…”.
- Encoding provável ISO-8859-1 (acentos apareceram corrompidos no console) — confirmar no parser (ticket 24).

## Limitações honestas
- **Defasagem de até ~7 dias** na base aberta da CVM. Para um plano de 3–6 meses com revisão semanal isso é aceitável, mas **não serve para reação no mesmo dia**. A UI deve dizer: “Documentos oficiais da CVM, atualizados semanalmente”.
- A classificação de materialidade é **sugerida por regras** (categoria `Fato Relevante` + palavras-chave do DR-15 no `Assunto`) e **confirmada pelo investidor** antes de virar `REVISAO_EXTRAORDINARIA`. Nada de IA sem supervisão.
- O conteúdo do documento (PDF) não é baixado nem processado no MVP: o app mostra metadados + link oficial.

## Recomendação
1. MVP: importador semanal do IPE (filtro Código CVM 906 + categorias `Fato Relevante`, `Comunicado ao Mercado`, `Dados Econômico-Financeiros`, `Relatório Proventos`), dedup por protocolo+versão, link oficial, data de entrega.
2. Entrada manual de notícia (para o que o investidor ler na imprensa ou no RI).
3. Botão “Abrir RI do Bradesco” e orientação para cadastrar alertas por e-mail no próprio RI.
4. Reavaliar fontes em tempo quase real somente se o investidor pedir, com termos verificados.

## Itens do ticket
- [x] Nenhuma fonte com scraping proibido ou paywall contornado.
