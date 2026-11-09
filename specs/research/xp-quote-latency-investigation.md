# Investigação: XP Bolsa (atraso de 15 min) × XP Carteira (aparentemente mais dinâmica)

- **Status:** Fase 0 — pesquisa documental concluída; experimentos pendentes (ver EPIC-07).
- **Data de acesso às fontes:** 09/11/2026.
- **Autor:** sessão Claude Code (Opus) — pesquisa web pública. Nenhum acesso à conta XP, nenhum tráfego autenticado capturado.
- **Relacionados:** [ADR-market-data-provenance](../adr/ADR-market-data-provenance.md), [0005-market-data-provider](../adr/0005-market-data-provider.md), [040-data-sources-and-freshness](../040-data-sources-and-freshness.md), [EPIC-07](../tickets/EPIC-07-quote-provenance-research.md).

## Legenda de confiabilidade

| Classe | Significado |
|---|---|
| **FATO-DOC** | Declarado em documentação pública oficial da fonte (URL + trecho). |
| **FATO-SEC** | Declarado em fonte secundária (imprensa, agregador). Não verificado na fonte primária. |
| **OBS** | Observado nas capturas de tela fornecidas pelo investidor. |
| **ARIT** | Conta aritmética reproduzível sobre OBS/FATO. |
| **INF** | Inferência razoável, não comprovada. |
| **HIP** | Hipótese a testar. Nunca tratar como fato. |
| **NÃO CONFIRMADO** | Procurado e não encontrado. |

## 1. Observações das capturas (09/11/2026, ~11h25 BRT)

Dados pessoais (nome do titular, conta) foram **omitidos** deliberadamente.

| ID | Tela | Observação | Classe |
|---|---|---|---|
| O1 | Bolsa | Rótulo literal “Cotações com atraso de 15 minutos”. | OBS |
| O2 | Bolsa | BBDC3F R$ 13,30 ▲2,07%; BBDC3 R$ 13,30 ▲2,07%. Nenhum horário de negócio exibido. | OBS |
| O3 | Carteira | Total R$ 531,20; resultado total R$ 22,80 (4,48%); resultado do dia R$ 10,00 (1,97%); valor aplicado R$ 508,40. | OBS |
| O4 | Carteira | BBDC3, quantidade 40, preço médio R$ 12,71, preço atual R$ 13,28, posição R$ 531,20. **Nenhum rótulo de atraso e nenhum timestamp exibidos.** | OBS |
| O5 | Carteira | Posição comprada via BBDC3F aparece consolidada como **BBDC3**. | OBS |
| O6 | Carteira (~11h01, relato do investidor) | BBDC3 R$ 13,32; posição R$ 532,80; lucro R$ 24,40 (4,80%). | OBS (relato, print não anexado nesta sessão) |

O relógio do telefone (11:25) é o horário da **captura**, não o horário do negócio.

### 1.1 Segunda rodada de observações (09/11/2026, 13h02–13h03, relato + 6 capturas)

| ID | Tela | Observação | Classe |
|---|---|---|---|
| O7 | Investimentos | “Total investido + Conta investimento”, **“Atualizado hoje às 12h17”** (carimbo explícito, ~45 min antes da captura); R$ 1.019,64; rentabilidade R$ 1,64 (0,16%, “161,41% do CDI”). | OBS |
| O8 | Investimentos | “Saldo conta investimento nacional” **R$ 486,56**, “Atualizado em 09/11/2026” (≠ saldo de referência R$ 491,60; diferença R$ 5,04). | OBS |
| O9 | Bolsa (13h03) | Rótulo “Cotações com atraso de 15 minutos”; **BBDC3F R$ 13,31 ▲2,15%**; BBDC3 R$ 13,30 ▲2,07% (BBDC3 idêntico ao das 11h25). | OBS |
| O10 | Carteira (13h03) | Sequência em ~1 min: **13,29** (531,60; 23,20 / 4,56%; dia 10,40 / 2,05%) → *pull-to-refresh com spinner* → **13,27** (530,80; 22,40 / 4,41%; dia 9,60 / 1,89%) → **13,29**. | OBS |
| O11 | Carteira | Relato do investidor: a tela atualiza sozinha “de segundos em segundos” e, ao puxar a lista para baixo, recarrega a cotação. | OBS (relato) |

| ID | Conta | Resultado | Leitura |
|---|---|---|---|
| A9 | 23,20 ÷ 508,40; 22,40 ÷ 508,40 | 4,56%; 4,41% | P&L total da Carteira bate com custo R$ 12,71. ✓ |
| A10 | Dia: 10,40 ÷ 508,40 = **2,05%** (÷ 521,20 = 2,00%); 9,60 ÷ 508,40 = **1,89%** (÷ 521,20 = 1,84%) | — | Base do “Resultado do dia” = **valor aplicado** em 4 de 4 observações (A6 deixa de ser inferência isolada; segue não documentado pela XP). |
| A11 | BBDC3F 13,31 ÷ 13,03 − 1 = **2,15%**; ÷ 13,04 (fech. oficial BBDC3F) = 2,07% | — | A variação exibida para BBDC3F usa o fechamento de **BBDC3** como base. Como agora o preço de BBDC3F (13,31) difere do de BBDC3 (13,30), o **preço** do fracionário é próprio. |
| A12 | 1.019,64 − 486,56 | 533,08 | Não é 40 × preço com tick de R$ 0,01 (533,08 ÷ 40 = 13,327); o total mistura carimbo 12h17 com outros componentes — não inferir. |

**Leitura (INF):** a Carteira usa um mecanismo de atualização bem mais frequente (polling de poucos segundos + pull-to-refresh) que a lista da Bolsa; a sequência não monotônica 13,29 → 13,27 → 13,29 em ~1 min é compatível tanto com negócios reais oscilando (BBDC3 teve ~30 negócios/min em média em 06/11) quanto com respostas de caches diferentes. **Frequência de atualização da tela não é latência da origem**; sem horário de negócio exibido, a latência da Carteira continua não mensurável.

## 2. Aritmética derivada

| ID | Conta | Resultado | Leitura |
|---|---|---|---|
| A1 | 40 × 13,28 = 531,20; 531,20 − 508,40 = 22,80; 22,80 ÷ 508,40 | 4,4847% → **4,48%** | A Carteira usa custo R$ 12,71 e a mesma fórmula de P&L bruto deste projeto. ✓ |
| A2 | 40 × 13,32 = 532,80; 24,40 ÷ 508,40 | 4,7994% → **4,80%** | Consistente. ✓ |
| A3 | 13,30 ÷ 1,0207 | 13,0303 → **13,03** | Fechamento anterior implícito na tela Bolsa = R$ 13,03. |
| A4 | brapi (EOD 06/11/2026): BBDC3 R$ 13,03 | — | Concorda com A3 (fonte não oficial; validar com COTAHIST — R-01). |
| A5 | 40 × (13,28 − 13,03) | **R$ 10,00** | “Resultado do dia” da Carteira usa fechamento anterior 13,03. ✓ |
| A6 | 10,00 ÷ 508,40 = 1,967% → **1,97%**; 10,00 ÷ 521,20 = 1,919% → 1,92% | — | **INF:** o percentual do dia na Carteira parece usar o **valor aplicado** como base, não o valor da posição no fechamento anterior. Nosso app definirá a base explicitamente (DR-07). |
| A7 | brapi (EOD 06/11/2026): BBDC3F R$ 13,06. 13,30 ÷ 13,06 − 1 | +1,84% | Se o fechamento de BBDC3F foi 13,06, os +2,07% exibidos para BBDC3F correspondem à base de **BBDC3** (13,03). Ver H6. |
| A8 | **COTAHIST oficial 06/11/2026:** BBDC3 13,03; **BBDC3F 13,04** (não 13,06). 13,30 ÷ 13,04 − 1 | +1,99% | O +2,07% exibido para BBDC3F só bate com a base de BBDC3. Ver [R-01](2026-11-09-r01-cotahist-and-b3-schedule.md). |

## 3. Pesquisa documental

### 3.1 B3 — política de market data

| ID | Fonte | Trecho (curto) | Classe |
|---|---|---|---|
| E1 | [B3 — Perguntas frequentes (distribuidores)](https://b3.com.br/pt_br/market-data-e-indices/servicos-de-dados/market-data/distribuidores/perguntas-frequentes/) | “os dados podem ser distribuídos em tempo real ou com atraso (15 minutos).” | FATO-DOC |
| E2 | idem | “Delay: Com atraso de até 15 minutos referente ao tempo em que ocorrem as negociações” | FATO-DOC |
| E3 | idem | Dados “de fim de dia e históricos a partir de D-1” “podem ser distribuídos sem custo pelos distribuidores ou redistribuidores”. | FATO-DOC |
| E4 | idem | Há “Taxa fixa para distribuição com delay apenas em ambientes abertos como websites…” — ou seja, dado atrasado **não é automaticamente gratuito** para o distribuidor. | FATO-DOC |
| E5 | [Política de Consumo de Market Data B3 (PDF V1.1)](https://www.b3.com.br/data/files/0D/97/1F/B7/4CCFF91094DCD8F9AC094EA8/Politica%20de%20Consumo%20de%20Market%20Data%20B3%20V1.1.pdf) | Atraso = distribuição “em período igual ou superior a 15 (quinze) minutos após a transmissão”. | FATO-DOC via trecho de busca; PDF não aberto integralmente. Há versões V1.2/V1.2.1 e 2027; vigência atual **não confirmada**. |

**Leitura (INF):** o rótulo “atraso de 15 minutos” da tela Bolsa é compatível com a modalidade “Delay” da B3. Tempo real exige contratação de market data B3 (diretamente ou via distribuidor autorizado). Uma corretora pode ter licença de tempo real para uso de clientes em telas específicas; **não há documento público encontrado** que diga em que telas a XP usa cada modalidade.

### 3.2 XP — API pública/oficial

| ID | Pergunta | Resultado | Classe |
|---|---|---|---|
| X1 | A XP oferece API pública para cotação a pessoa física? | Nenhum portal de desenvolvedor oficial da XP encontrado em `xpi.com.br`. Agregadores citam “developer portal” genérico sem link verificável. | **NÃO CONFIRMADO** |
| X2 | API para leitura de carteira do investidor PF? | A XP participa do Open Finance desde out/2022 ([startups.com.br](https://startups.com.br/negocios/com-dados-compartilhados-e-pagamentos-abertos-xp-entra-no-open-finance/), [Forbes](https://forbes.com.br/forbes-money/2022/10/xp-entra-no-open-finance-para-personalizar-investimentos-dos-clientes/)); termos Open Finance do grupo citam compartilhamento de produtos de investimento ([Rico](https://www.rico.com.vc/documentos/termos-e-condicoes-open-finance/)). | FATO-SEC |
| X3 | Uma pessoa física pode consumir essas APIs diretamente? | Open Investments (fase 4) começou em set/2023 e abrange renda variável ([InfoMoney](https://www.infomoney.com.br/minhas-financas/open-investments-nova-etapa-do-open-finance-agora-abarca-os-investidores-veja-o-que-muda-na-pratica/)). Pelo desenho regulatório do Open Finance, quem **recebe** dados é instituição participante autorizada, não o próprio cliente PF. | INF (confirmar na Resolução Conjunta nº 1/2020 e no portal Open Finance Brasil) |
| X4 | Tempo de atualização da cotação no app XP | Nenhuma página oficial de ajuda encontrada que documente atraso da Carteira. | **NÃO CONFIRMADO** |

**Conclusão X:** não há integração autorizada viável com a XP para este projeto. **Nenhum endpoint da XP será usado ou inventado.**

### 3.3 Provedores candidatos

| ID | Fonte | Fato | Classe |
|---|---|---|---|
| P1 | [brapi FAQ — delay por plano](https://brapi.dev/faq/qual-a-diferenca-real-no-atraso-delay-dos-dados-entre-os-planos) | “As cotações têm delay aproximado de 30 minutos no Gratuito, 15 minutos no Startup e 5 minutos no Pro.” / “Os planos públicos da brapi não oferecem feed tick-by-tick nem execução de ordens.” | FATO-DOC |
| P2 | [brapi — preços](https://brapi.dev/pricing) | Gratuito: R$ 0, 15.000 req/mês, 1 ativo por requisição, histórico até 3 meses, timeframe só `1d`. Startup R$ 99,99/mês (cobrança anual), 150.000 req/mês, 10 ativos, ~15 min. Pro R$ 116,66/mês (anual), 500.000 req/mês, ~5 min, intraday. “Os dados são em tempo real? Não.” | FATO-DOC (preço mensal sem desconto ambíguo na página) |
| P3 | [brapi — BBDC3F](https://brapi.dev/quote/BBDC3F.md), [BBDC3](https://brapi.dev/quote/BBDC3.md) | Ambos os tickers listados. Em 06/11/2026: BBDC3 R$ 13,03; BBDC3F R$ 13,06. Página declara “Dados de preço exclusivamente EOD; não são tempo real”. | FATO-DOC |
| P4 | [brapi — docs ações](https://brapi.dev/docs/acoes) | `GET /api/quote/{tickers}`, campos `regularMarketPrice`, `regularMarketTime` (ISO-8601 UTC), `regularMarketPreviousClose`, `regularMarketVolume`; auth `Authorization: Bearer` ou `token`. A **semântica** de `regularMarketTime` (horário do negócio × horário de atualização) não é documentada. | FATO-DOC + lacuna |
| P5 | brapi — termos de uso | Páginas `/termos` e `/terms-of-use` retornaram 404 em 09/11/2026. Termos de redistribuição/cache **NÃO CONFIRMADOS**. FAQ de preços diz que planos pagos servem a uso comercial. | NÃO CONFIRMADO |
| P6 | [HG Brasil — docs finance](https://hgbrasil.com/docs/finance) | Cotações “atualizadas a cada 15 a 45 minutos durante o pregão”; limites do plano gratuito não confirmados na fonte primária. | FATO-DOC (parcial) |
| P7 | [Twelve Data — B3](https://support.twelvedata.com/en/articles/5070642-brazil-stock-exchange-b3) | BOVESPA com dado **fim de dia**, disponível no plano pago Grow, não no gratuito. | FATO-DOC (via resumo de busca) |
| P8 | Alpha Vantage | Cobertura `.SAO` para BBDC3/BBDC3F **não confirmada**; plano gratuito ~25 req/dia. | NÃO CONFIRMADO |
| P9 | [B3 — Cotações históricas (COTAHIST)](https://www.b3.com.br/pt_br/market-data-e-indices/servicos-de-dados/market-data/historico/mercado-a-vista/cotacoes-historicas/) + [layout](https://www.b3.com.br:443/data/files/33/67/B9/50/D84057102C784E47AC094EA8/SeriesHistoricas_Layout.pdf) | Arquivos anuais, mensais e diários; OHLC, volume. Parser comunitário usa `TPMERC 020` para fracionário ([b3parser](https://github.com/diogolr/b3parser)) — confirmar no PDF oficial. Combinado com E3: EOD/D-1 é distribuível sem custo. | FATO-DOC + INF |
| P10 | Yahoo Finance e scrapers de portais | Sem API oficial pública documentada para este uso; termos restritivos. **Descartado** por governança. | INF |

### 3.4 Calendário e horário B3 (impacta “mercado aberto/fechado”)

- A partir de 03/11/2026 (fim do horário de verão nos EUA), o mercado à vista e o fracionário negociam das **10h às 17h55**, com call de fechamento até **18h**, até 14/03/2027 ([B3 notícia](https://www.b3.com.br/pt_br/noticias/b3-ajusta-horarios-de-negociacao-de-acoes-e-derivativos-acompanhando-fim-do-horario-de-verao-nos-eua.htm), [Jornal do Comércio](https://www.jornaldocomercio.com/economia/2026/10/1268516-b3-amplia-horario-de-negociacao-ate-17h55-a-partir-de-3-11-com-fim-do-horario-de-verao-nos-eua.html)). Classe: FATO-SEC (ofício circular oficial não aberto). **Implicação:** horário é **configuração versionada**, nunca constante no código (ticket M-04, R-06).
- O Brasil não adota horário de verão desde 2019, mas a grade da B3 muda com o DST dos EUA. Testes devem cobrir as duas grades.

## 4. Hipóteses sobre a diferença Bolsa × Carteira

Nenhuma hipótese é afirmada como fato. Testes possíveis usam **apenas** meios autorizados (observação manual, dados oficiais públicos, provedores com uso permitido).

| ID | Hipótese | Evidência a favor | Evidência contra / limites | Como testar (permitido) |
|---|---|---|---|---|
| H1 | Telas usam feeds/licenças distintos (Bolsa = delay; Carteira = outra modalidade). | Só a Bolsa exibe rótulo de atraso (O1 × O4). | Ausência de rótulo ≠ tempo real. Nenhum documento XP. | Perguntar ao atendimento XP por escrito (canal oficial) e registrar resposta. |
| H2 | Mesma origem, cache/TTL diferentes. | Valores próximos (13,30 × 13,28). | Dois pontos não identificam TTL. | Observação manual repetida (R-02). |
| H3 | Carteira usa outro **tipo de preço** (último negócio × referência/ajustado). | — | Nada observado. | Comparar com OHLC oficial do dia: se o preço da Carteira cair fora de [mín, máx] da sessão, não é último negócio. |
| H4 | Sincronização da posição separada da atualização de preço. | Posição consolidada em BBDC3 (O5). | Irrelevante para o preço. | — |
| H5 | Diferença de transporte (polling/streaming). | Carteira “mudou” entre 11h01 e 11h25 (O6 → O4). | Transporte não altera latência da **origem**; mudança de valor não prova latência zero. | Fora do escopo — não inspecionamos o app XP. |
| H6 | Lista da Bolsa exibe cotação de BBDC3 também para BBDC3F. | Mesmo preço e mesmo % (O2); com fechamento **oficial** de BBDC3F = 13,04, o +2,07% só bate com a base de BBDC3 (A8). | Não sabemos se o preço 13,30 é negócio do fracionário; outra referência não documentada é possível. | **R-01 concluído (09/11/2026): parcialmente confirmada** — a variação de BBDC3F usa a base do lote; a origem do preço segue inconclusiva. |
| H7 | Carteira também é atrasada, com janela/arredondamento distintos. | Nenhum rótulo, mas também nenhum timestamp. | — | R-02 (limitado). |
| H8 | Carteira faz polling de poucos segundos + pull-to-refresh, possivelmente contra réplicas de cache distintas. | O10/O11: mudanças em segundos, sequência não monotônica. | Oscilação real do mercado explica igualmente. | Observar se valores “voltam” com frequência maior que a de negócios; inconclusivo sem timestamp. |
| H9 | A lista da Bolsa atualiza em lote (snapshot de 15 min). | BBDC3 13,30 / 2,07% idêntico às 11h25 e 13h03; BBDC3F mudou de 13,30 para 13,31. | Duas amostras. | Mais observações espaçadas (R-02). |

## 5. Modelo de latência e métricas propostas

Cadeia: **negócio na B3** → **provedor publica** → **backend coleta** → **API entrega** → **navegador renderiza**.

| Campo | Definição | Fonte do relógio |
|---|---|---|
| `marketTimestamp` | Horário do negócio/fechamento a que o preço se refere. `null` se o provedor não informar. | Provedor |
| `timestampSemantics` | `LAST_TRADE` \| `PROVIDER_UPDATE` \| `SESSION_CLOSE` \| `UNKNOWN`. brapi começa como `UNKNOWN` até a PoC (R-03). | Nosso mapeamento |
| `providerTimestamp` | Horário em que o provedor diz ter gerado o dado, se houver. | Provedor |
| `receivedAt` | Recebimento no backend. | Servidor (NTP) |
| `servedAt` | Resposta da API. | Servidor |
| `renderedAt` | Pintura no cliente, corrigida por `clientClockOffsetMs` estimado via `servedAt`/`Date`. | Cliente |
| `quoteDelaySeconds` | `receivedAt − marketTimestamp`; `null` se faltar timestamp (UI: **NÃO INFORMADO**, nunca `0s`). | Derivado |
| `quoteAgeSeconds` | `agora − marketTimestamp` no momento da exibição. | Derivado |
| `dataQuality` | `AO_VIVO_VERIFICADO` \| `ATRASADO` \| `ULTIMO_FECHAMENTO` \| `DESATUALIZADO` \| `INDISPONIVEL` (regras em [040](../040-data-sources-and-freshness.md)). | Derivado |
| `sourceName`, `sourceTermsUrl`, `sourcePlan`, `declaredDelaySeconds` | Proveniência contratual. | Configuração |
| `isRealtimeVerified` | `true` somente com contrato de tempo real **e** atraso medido ≤ limite. Com provedores gratuitos: sempre `false`. | Derivado |

## 6. Experimento manual consentido (R-02)

**Objetivo:** descrever, sem acessar a conta XP de forma automatizada, como os preços exibidos na XP se relacionam com dados de fontes autorizadas.

- **Coleta:** o próprio investidor anota (ou fotografa e transcreve) em horários amostrados: horário do relógio do celular (com hora automática/NTP ativa), preço BBDC3 e BBDC3F na tela Bolsa, preço BBDC3 na Carteira e, no mesmo instante, os valores do painel “Transparência da cotação” do PWA. Registro na tela de experimento do PWA ou no modelo [manual-observation-template.csv](./fixtures/manual-observation-template.csv).
- **Amostra:** 3 observações por pregão (≈10h30, 13h00, 16h30) por 10 pregões → 30 pares. Anotar dias de baixa volatilidade.
- **Referência pós-pregão:** OHLC oficial COTAHIST do dia (BBDC3 lote padrão e BBDC3F fracionário).
- **Análises:** (a) preço XP dentro de [mín, máx] oficial? (b) diferença XP Carteira − XP Bolsa em ticks (R$ 0,01); (c) diferença XP × provedor com `marketTimestamp` conhecido.
- **Incertezas e vieses:** tick de R$ 0,01 gera empates (preço igual não prova mesmo instante); tempo de reação humano (±5–20 s); refresh do app desconhecido; baixa volatilidade torna latências indistinguíveis; amostra pequena; seleção de horários; relógio do celular ≠ relógio da B3.
- **Limite honesto:** sem horário de negócio exibido pela XP, o experimento **não mede** a latência da Carteira; no máximo aponta consistência ou inconsistência com hipóteses. Resultado esperado: “inconclusivo, com limites”, e isso é aceitável.

## 7. Proibições (reafirmadas)

Sem engenharia reversa de API privada, captura de tráfego autenticado da XP, interceptação TLS, scraping de telas protegidas, reutilização de tokens/cookies, automação de login, bypass de licença ou extração de credenciais. Playwright apenas contra o PWA próprio e mocks.

## 8. Conclusões

1. **Não há fonte oficial** que permita afirmar que a Carteira da XP é “tempo real”. A ausência de rótulo de atraso não prova ausência de atraso.
2. A tela Bolsa declara atraso de 15 min, compatível com a modalidade “Delay” da B3 (E1/E2).
3. Os cálculos da Carteira **batem exatamente** com custo R$ 12,71 e P&L bruto deste projeto (A1/A2), o que valida a fonte de verdade da carteira. O % do dia parece usar outra base (A6), e o app deve explicar isso ao usuário.
4. Para o MVP: **brapi Gratuito (~30 min, rotulado ATRASADO)** para acompanhamento intradiário informativo, **COTAHIST oficial** para fechamento e reconciliação (inclusive fracionário) e **entrada manual** como fallback rotulado. Decisões do plano usam preço de **fechamento**, coerente com revisão diária pós-pregão.
5. O PWA pode oferecer **atualização visual rápida de dados atrasados**, mas sempre exibindo a idade real. WebSocket/SSE não transformam dado atrasado em tempo real. Nunca prometer latência menor que a contratada.
6. (13h03) Replicar o comportamento da Carteira XP — preço mudando a cada poucos segundos — **exige feed licenciado de baixa latência**; com a brapi Gratuita, polling de segundos ou pull-to-refresh só repetiriam o mesmo dado de ~30 min. O app oferecerá “Atualizar agora” honesto (ver RF-17), mostrando quando o dado realmente mudou.

## 9. Questões em aberto

- Q1: semântica de `regularMarketTime` na brapi (R-03).
- Q2: vigência da Política de Market Data B3 e enquadramento de uso **pessoal, não redistribuído** de dado atrasado via provedor (para o MVP, o provedor é o licenciado; o app não redistribui ao público).
- ~~Q3: horário de publicação do arquivo COTAHIST diário~~ — parcialmente respondida em R-01: arquivo de 06/11 gerado às 20h24 do mesmo dia (timestamp interno); horário exato de disponibilidade será medido no ticket 10.
- Q5: a brapi mostrou BBDC3F 13,06 como EOD de 06/11, enquanto o oficial foi 13,04 — entender a origem dessa diferença na PoC (ticket 09).
- Q4: termos de uso da brapi (páginas 404 em 09/11/2026).
