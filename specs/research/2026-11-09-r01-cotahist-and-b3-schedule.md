# R-01 / R-06 — COTAHIST de 06/11/2026, grade B3 e publicação do arquivo (ticket 02)

- **Data:** 09/11/2026 · **Executor:** sessão Claude Code · **Ticket:** [02](../tickets/issues/02-cotahist-06-11-grade-b3-oficial-e-horario-de-publicacao.md)
- **Método:** download dos arquivos **públicos** da B3 (sem login) em diretório isolado; parsing com script Python próprio (biblioteca padrão), conferindo o layout oficial.

## 1. Arquivos usados
| Arquivo | URL | Resultado |
|---|---|---|
| `COTAHIST_D06112026.ZIP` | `https://bvmf.bmfbovespa.com.br/InstDados/SerHist/COTAHIST_D06112026.ZIP` | HTTP 200, 469.683 bytes; cabeçalho `00COTAHIST.2026BOVESPA 20261106` |
| `SeriesHistoricas_Layout.pdf` (rev. 05/10/2020) | [B3](https://www.b3.com.br:443/data/files/33/67/B9/50/D84057102C784E47AC094EA8/SeriesHistoricas_Layout.pdf) | HTTP 200, 10 páginas |

## 2. Layout confirmado (FATO-DOC, PDF oficial)
| Campo | Posição | Observação |
|---|---|---|
| Tipo de registro | 01–02 | `01` = cotação |
| Data do pregão | 03–10 | `AAAAMMDD` |
| CODBDI | 11–12 | `02` lote padrão; **`96` = “MERCADO FRACIONARIO”** |
| CODNEG | 13–24 | ticker |
| TPMERC | 25–27 | **`010` = VISTA; `020` = FRACIONÁRIO** |
| PREULT | 109–121 | preço do último negócio, N(11)V99 |
(PREABE 57–69, PREMAX 70–82, PREMIN 83–95, PREMED 96–108, TOTNEG 148–152, QUATOT 153–170, VOLTOT 171–188 — consistentes com os valores extraídos: QUATOT × PREMED ≈ VOLTOT.)

## 3. Resultado oficial de 06/11/2026 (FATO-DOC)
| Ticker | BDI/TPMERC | Abertura | Máx. | Mín. | Médio | **Fechamento** | Negócios | Quantidade |
|---|---|---|---|---|---|---|---|---|
| BBDC3 | 02/010 | 12,77 | 13,12 | 12,65 | 12,99 | **13,03** | 14.560 | 9.221.200 |
| BBDC3F | 96/020 | 12,84 | 13,13 | 12,65 | 12,96 | **13,04** | 7.136 | 127.784 |

Fixture: [fixtures/cotahist-2026-11-06-bbdc.json](fixtures/cotahist-2026-11-06-bbdc.json).

## 4. Conclusões
1. **Fechamento de BBDC3 = R$ 13,03 (confirmado).** Bate com a base implícita da tela Bolsa da XP (13,30 ÷ 1,0207) e com a brapi.
2. **Fechamento de BBDC3F = R$ 13,04 (oficial), não R$ 13,06** como mostrava a página EOD da brapi em 09/11/2026. Divergência de R$ 0,02 em dado “EOD” de provedor gratuito ⇒ reforça o ADR-0005: fechamentos e gatilhos usam COTAHIST oficial.
3. **H6 — parcialmente confirmada:** a XP mostrou BBDC3F a 13,30 com +2,07%. Sobre o fechamento oficial do BBDC3F (13,04), 13,30 daria **+1,99%**; o +2,07% só aparece com a base de **BBDC3 (13,03)** (ARIT). Portanto, a variação exibida para BBDC3F usa o fechamento do lote padrão como referência (ou a XP usa outro preço de referência não documentado). Se o **preço** 13,30 é um negócio do fracionário ou do lote padrão continua **inconclusivo**.
4. Implicação para o app: BBDC3F terá variação calculada sobre **seu próprio fechamento oficial** e, por isso, pode divergir da XP. O painel Transparência mostrará a base usada.
5. Em 06/11/2026 o fracionário teve 7.136 negócios e preço médio R$ 12,96, abaixo do lote (R$ 12,99): liquidez e preço do fracionário diferem do lote, justificando a separação.

## 5. Publicação do arquivo diário
- Data/hora interna do arquivo no zip: **06/11/2026 20:24:52** (fuso não declarado; provavelmente horário de Brasília) — INF.
- Em 09/11/2026 às 13h02, `COTAHIST_D09112026.ZIP` retornava **404** (o pregão ainda não terminou); `D07112026` (sábado) também 404 — FATO (observado).
- **Decisão operacional:** importar o arquivo do pregão D a partir das 21h00 de D, com novas tentativas até 08h00 de D+1; se ausente, usar o fechamento do provedor rotulado como não oficial. Horário exato de publicação será medido pelos `job_runs` (ticket 10).

## 6. Grade de negociação B3 (FATO-DOC)
- Nota oficial de 28/10/2026 ([B3](https://www.b3.com.br/pt_br/noticias/b3-ajusta-horarios-de-negociacao-de-acoes-e-derivativos-acompanhando-fim-do-horario-de-verao-nos-eua.htm)): “a partir de 3 de novembro” “a negociação regular ocorrerá das 10h às 17h55, seguida pelo call de fechamento, das 17h55 às 18h.” Cita o “Ofício Circular 050/2026-VNC”.
- Tabela oficial de horários ([B3 — horário de negociação/ações](https://www.b3.com.br/pt_br/solucoes/plataformas/puma-trading-system/para-participantes-e-traders/horario-de-negociacao/acoes/)): uma única linha cobre “Mercado a vista, fracionário, balcão organizado e fundos de investimento” ⇒ **fracionário segue a mesma grade** (FATO-DOC). Valores da linha: 09:30, 09:45, 09:45, 10:00, 10:00, 17:55, 17:55, 18:00, 18:25, 18:45 — leitura INF: cancelamento 09:30–09:45, pré-abertura 09:45–10:00, negociação 10:00–17:55, call 17:55–18:00; 18:25–18:45 refere-se a after-market/cancelamento apenas em vencimento de opções (nota de rodapé).
- **Data de término** da grade (14/03/2027) vem só de fonte secundária; a nota oficial não a informa ⇒ configuração com `validTo` a confirmar quando a B3 publicar o próximo ajuste.

## 7. Feriados (parcial)
- Página oficial de feriados ([B3](https://www.b3.com.br/pt_br/solucoes/plataformas/puma-trading-system/para-participantes-e-traders/calendario-de-negociacao/feriados/)) lida parcialmente; trechos de nov/dez/2026 vieram de resumo, **não verbatim**: sem pregão em 20/11 (Consciência Negra), 24/12 (expediente interno), 25/12 (Natal), 31/12 (expediente interno). 15/11/2026 cai num domingo. 2027 ainda não publicado na página.
- **Ação:** o ticket 08 deve reler a página oficial e gravar os feriados com citação verbatim; até lá, essas datas são INF.

## 8. Itens do ticket
- [x] Hipótese H6 marcada (parcialmente confirmada quanto à base da variação; inconclusiva quanto à origem do preço).
- [x] Fonte, data de acesso e trecho para cada fato (acesso: 09/11/2026).
