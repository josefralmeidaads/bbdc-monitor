# R06 — Trust & XP Parity (11/11/2026)

Missão de auditoria independente sobre a auditoria temporal do mesmo dia. **Só fatos verificados**: cada linha cita teste,
medição ou arquivo. Nada aqui muda regra financeira; propostas que mudariam comportamento estão marcadas **PROPOSTA**
(dependem de autorização). Evidências com imagens da conta ficam **fora do Git**, em `BBDC_BACKUPS/auditoria-temporal/`
(138 arquivos, `MANIFESTO.json`/`.csv` com SHA-256 conferido duas vezes, somente leitura).

## 1. Contrato canônico de evento de mercado (o que existe hoje)

Fonte única de mercado: MetaTrader 5 da corretora (servidor XPMT5-DEMO), via ponte local só leitura (ADR-0010).
Conversão do relógio do servidor (UTC−3 medido) para instante UTC acontece **uma vez**, no `Mt5Provider` do worker
(`mt5-provider.ts:109` ticks, `:119` barras). Banco e API guardam UTC; o relógio de São Paulo só aparece na apresentação
e no agrupamento.

| Campo do contrato | Último negócio (`quote_snapshots`) | Candle M1 (`quote_bars`) | Pregão (`session_stats`) | Observação |
|---|---|---|---|---|
| Ativo / mercado | `symbol`, `market` | `symbol`, `market` | `symbol`, `market` | BBDC3 = LOTE_PADRAO; BBDC3F = FRACIONARIO (séries independentes) |
| Fonte / tipo de feed | `source` (MT5, MANUAL, FAKE), `source_plan`, `declared_delay_seconds` | `source` | `source` | Proveniência do feed da corretora **não verificável** (ver §3) |
| Timeframe | — | M1 (5m/15m/1h/1D agregados na API) | dia | 30 min **não existe** no app |
| Timestamp original | `time_msc` do tick de NEGÓCIO (ponte, ms, relógio do servidor) | `time` da barra (s, servidor) | `lastBarTime` | Não persistido cru; reconstruível pelo offset |
| Timestamp UTC | `market_timestamp` | `bar_start` (INÍCIO, fim excluso) | `session_date` | Candle “13:32” = [13:32:00, 13:33:00) SP |
| Recebimento | `received_at` | `received_at` = última **releitura** (janela de 2 min) | `received_at` | Não é a chegada do minuto |
| Processamento / apresentação | — / `servedAt` (API) + idade viva na tela | — | — | Idade viva = idade no servidor + tempo desde a resposta |
| OHLC | — | `open/high/low/close` NUMERIC | — | |
| Bid / Ask | lidos na ponte, **não persistidos** | — | — | Não exibidos (não inventar) |
| Last | `price` (priceType LAST_TRADE) | — | — | |
| Volume de ações | — | `volume` = `real_volume` do MT5 (ações) | — | Nunca `tick_volume` (`bridge.py:75`) |
| Volume financeiro | — | — | — | **Estimado** (Σ ações × fechamento do minuto), exibido com “≈” |
| Quantidade de negócios | — | — | `deals` (`session_deals` do MT5) | = “Qtd. Negociada” da corretora |
| Volume de ticks | — | — | — | Não coletado (contagem de ticks ≠ ações) |
| Estado do candle | — | implícito: o último do pregão aberto está em formação | — | |
| Estado da conexão / idade | `dataQuality` (spec 040), `quoteAgeSeconds`, aviso “Sem conexão” (>10 s) | — | — | |

## 2. Qualidade dos dados (inspetor `inspectBars`, `packages/domain/src/market-data-quality.ts`)

Só lê e relata (teste “nunca altera a série recebida”). Códigos: DUPLICADO, FORA_DE_ORDEM, INICIO_DESALINHADO,
PRECO_INVALIDO, OHLC_INCOERENTE, VOLUME_INVALIDO, VOLUME_FORA_DO_LOTE (lote padrão = múltiplos de 100: 3.060 candles reais,
0 exceções), DIA_SEM_PREGAO, FORA_DO_PREGAO, CALENDARIO_NAO_CONFIGURADO, ULTIMO_NEGOCIO_FORA_DO_CANDLE,
COBERTURA_INCOMPLETA (1º candle > 30 min depois da abertura ou, pregão encerrado, último > 30 min antes do call).
Minutos sem negócio contam como **liquidez**, nunca como erro.

**Banco real (03–11/11/2026, só leitura):** BBDC3 3.062 candles e BBDC3F 3.076, 7 pregões, maior lacuna interna 1 min.
Único achado: `COBERTURA_INCOMPLETA` em **03/11** (1º candle 11:09 nos dois ativos; coleta começou tarde). O RETOMADA
falava em “126 min de 03/11”: o começo do pregão mostra 69 min; a diferença fica a esclarecer.
**BBDC3 × BBDC3F (mesmo minuto):** 3.053 minutos com candle nos dois, 8 só no lote, 23 só no fracionário;
|fechamento lote − fracionário| = 0 ¢ em 881, 1 ¢ em 1.462, 2 ¢ em 586, 3 ¢ em 106, 4 ¢ em 11, ≥5 ¢ em 7. São séries
diferentes; o app não presume igualdade (posição e resultado do dia usam sempre o lote padrão, ADR-0006 §4).
**Cabeçalho do Ativo:** preço = fechamento do último candle (`quote_bars`); “negócio HH:MM:SS” = `quote_snapshots`.
30 leituras de 2 s: iguais 30/30 e negócio dentro da faixa do candle 30/30 (risco só latente).

## 3. Matriz XP × JFA

Status: **EQ** equivalente · **CONV** diferente por convenção · **FEED** diferente por feed · **DEF** defeito confirmado ·
**NV** não verificável. Evidência: gravação 14:20–14:26 e prints do investidor de 11/11 (fora do Git).

| Área | XP | JFA | Unidade / convenção | Evidência | Status |
|---|---|---|---|---|---|
| A. Lista: Preço, Mín., Máx., Abertura, Fech. Anterior | Lista de ativos | Lista de ativos (`AssetList`) | R$, pregão do dia | captura simultânea 13:01:25 (mesmos valores); prints de instantes diferentes divergem pelo negócio seguinte | EQ |
| A. Lista: Vol. Negociado | “40,53M” | “≈ R$ 40,6 mi” | R$; JFA **estimado** | prints 14:34 | CONV (estimativa rotulada) |
| A. Lista: Qtd. Negociada | “5.296K” | “Negócios 5.296” | nº de negócios | print 14:27 | EQ |
| A. Lista: Data/hora | hora do último negócio | “negócio HH:MM:SS” | último negócio, não relógio | captura simultânea 13:01:25 | EQ |
| B. Gráfico 1 min | candles | candles (Lightweight Charts 5.2.1) | rótulo = INÍCIO do minuto | comparador: XP 9/9, JFA 10/10 com o MT5 no deslocamento 0 | EQ |
| C. Cabeçalho Abr/Máx/Mín/Fch | do candle sob o cursor | idem (`CandleReadout`) | candle marcado por `start` | gravação; E2E `candle-identity` | EQ |
| C. Cabeçalho “Vol” | BBDC3: total de **negócios do dia**; BBDC3F: volume do candle | volume do candle (ações) | — | 5,29K = Qtd. Negociada 5.296; BBDC3F 90/44 = MT5 | CONV (XP inconsistente entre mercados; JFA não copia) |
| D. Hover sobre candle | rótulo = candle | rótulo = candle | — | gravações 1–3 + E2E (PC e toque longo no celular); BBDC3F: XP 4/4 e JFA 1/1 com OHLC **e** volume únicos no mesmo minuto (gravação 3) | EQ |
| D. Hover no vazio à direita | rotula minutos **futuros**, cabeçalho no último candle | fica no último candle real | — | prints 14:27/14:34; gravação 14:23:16–18 | CONV (a XP é ambígua; JFA não copia) |
| E. Eixo X | horário SP | horário SP (`chart-time.ts`) | marcas por hora | testes `chart-time.test.ts` (inclui paridade com o fuso IANA em 2026) | EQ |
| E′. Janela visível | ≈ 13:05 → 16:16 (~8 px/candle; ~2 posições vazias) | ≈ 13:15 → 16:22 (~6 px/candle; 6 vazias) | — | quadro de 16:14:30 (§8) | CONV (largura, zoom padrão e folga diferentes; mesmos candles dentro) |
| F. Volume do candle | BBDC3F igual ao MT5; BBDC3 ver C | ações (`real_volume`) | ações | 2/2 BBDC3F | EQ/CONV |
| G. Último negócio | preço + hora | preço + hora + idade + qualidade | — | 30/30 cabeçalho = negócio | EQ (JFA mais explícito) |
| H. Indicadores | ferramentas da XP | **nenhum** indicador técnico | — | inventário do código | NV (fora do escopo atual) |
| I. Badge da posição “75 C R$ x” | resultado do dia | DR-07 v2 | quantidade atual | −R$ 2,80 e −R$ 5,80 iguais nos mesmos instantes | EQ |
| I. Preço médio | 12,71 (até liquidar) | 13,10 (custo real) | — | conciliação ticket 11 | CONV (proposital; nunca copiar a XP) |
| I. % do dia | outra base | DR-07 v2 (abertura + compras) | — | spec 030 | CONV (InfoTip avisa) |
| J. Atualização | contínua | 2 s com a tela visível; pausa minimizada/aba de trás; volta em ~4 ms | — | medição em Chrome comum sem automação | EQ visível / NV XP em segundo plano |

**Feed:** OHLC coincidiu em todos os candles comparados (XP 9 BBDC3; BBDC3F 2 com rótulo inferido) e o volume do
BBDC3F em 2/2. Isso é **compatível** com a mesma origem (B3 via XP), mas **não prova** a proveniência do feed: não há
documento da corretora nem identificador de feed. Status: NV.

**Modo de apresentação “XP”:** não recomendado. As duas diferenças de convenção (rótulo de minuto futuro e “Vol” =
negócios no BBDC3) são ambíguas na própria XP; copiá-las pioraria a confiabilidade sem ganho de dado.

## 4. Consultor JFA — o que cada número é

Inventário completo (44 itens) feito por agente de leitura e conferido nos pontos críticos. Telas **Plano e alertas**
e **Notícias** são placeholders; o worker **não** avalia plano nem alerta (tickets 14/15). Não há indicador técnico,
preço-alvo, probabilidade, projeção nem sugestão de compra/venda no código. O “Conselheiro” só emite
DADOS_INSUFICIENTES (sem cotação) ou “plano ainda não avaliado”.

| Classe | Exemplos (tela) | Tratamento |
|---|---|---|
| Fato de mercado | último negócio, OHLC, ações negociadas, Qtd. negociada | fonte + horário + idade + qualidade |
| Cálculo determinístico | quantidade, custo, preço médio, posição, resultado (não realizado), resultado do dia (DR-07 v2), referência do dia, caixa | `decimal.js`, testes de domínio com exemplos independentes |
| Estimativa | volume financeiro (“≈”), resultado não realizado (nota na Início) | rotulado |
| Heurística | virada da referência às 21:50 (prints, “sem fonte oficial”); MT5 sem atraso declarado = 0 s | **PROPOSTA** rotular |
| Opinião / cenário / previsão | **nenhum** | — |
| Informação insuficiente | DADOS_INSUFICIENTES, “NÃO INFORMADO” | explícito |

## 5. Estados de confiabilidade (critérios objetivos)

Existentes: `dataQuality` (AO_VIVO_VERIFICADO inalcançável; ATRASADO = idade ≤ atraso declarado + max(600 s, atraso/2)
com o pregão aberto; ULTIMO_FECHAMENTO = negócio ≥ call do último pregão; DESATUALIZADO; INDISPONIVEL), idade viva e
“Sem conexão” (>10 s sem resposta com a tela visível). Mercado fechado não gera alerta falso (ULTIMO_FECHAMENTO).
**PROPOSTA** “Divergência detectada”: só quando o inspetor acusar código de **erro** (não liquidez) no pregão exibido;
“Em recuperação”: primeira resposta boa depois de “Sem conexão”, por 1 ciclo. Nenhum estado decorativo.

## 6. Métricas de confiabilidade (medidas em 11/11)

| Métrica | Valor medido | Meta proposta |
|---|---|---|
| Negócio → banco | mediana 0 s, p95 1–2 s | p95 ≤ 5 s no pregão |
| Relógio PC × internet × MT5 | ±1 s; MT5 até ~1 s à frente | |offset| ≤ 2 s (acima: aviso) |
| Cadência da tela visível | 9–10 pedidos/20 s, máx. 2,4 s | ≤ 3 s |
| Retomada após minimizar | 1º pedido em 4 ms | ≤ 2 s |
| Cobertura de coleta | 7 pregões, 1 com início tardio (03/11) | 0 COBERTURA_INCOMPLETA |
| Recursos | node 15 % de 1 núcleo/1,5 GB (todo o `pnpm dev`); MT5 0,5 %/128 MB; ponte ~0 % | — |

## 7. Prioridades

**Corrigido nesta missão (TDD):** P1 “Atual/Preço atual” com dado desatualizado ⇒ “Últ/Último preço”; P2 legenda
“Acima dela, a posição está no lucro” ⇒ fato + ressalva de taxas e imposto; P2 log da conferência pós-pregão dizia
“divergentes acusados” quando eles são regravados; (auditoria anterior) P1 “Object is disposed” na troca BBDC3 ↔ BBDC3F.

**PROPOSTAS (aguardam autorização):**
- P1 Conferência pós-pregão regrava candles divergentes sem guardar o valor anterior (só a lista de minutos no
  `job_runs`): guardar antes/depois no `details` (sem migration).
- P1 latente “Resultado total” = só não realizado; com vendas/proventos, o rótulo enganaria (DTO já tem
  `realizedPnl`/`incomeReceived`).
- P2 Chip “75 C R$ x” do gráfico sem data do pregão (fora do pregão mostra o último gravado).
- P2 Cotação MANUAL com horário digitado mais novo vence a do MT5.
- P2 Heurística das 21:50 e atraso 0 s do MT5 apresentados como fato.
- P3 −3 h fixo em domínio/gráfico × fuso `America/Sao_Paulo` em `format.ts` (divergiriam se o horário de verão voltar);
  −3 h duplicado em `manual-quote.ts`.
- P3 Lacuna de 03/11 (69 min no começo × “126 min” do RETOMADA): conferir com `pnpm bars:check`.
- P3 Timeframe de 30 min não existe (pedido da missão): só com decisão de produto.

## 8. Consolidação (11/11/2026, tarde) — fatos novos

**Semântica do tempo do MT5 (provada com dado ao vivo).** A documentação do pacote Python chama os tempos de “UTC”, mas
neste servidor (XPMT5-DEMO) eles são o **relógio de São Paulo escrito como época UTC**: tick cru − UTC real = −3,0035 h;
1º candle cru de 11/11 = “10:08” (se fosse UTC real, seria 07:08 SP, com o mercado fechado). Logo a conversão −3 h do
`Mt5Provider` é necessária e única; banco/API guardam o instante real; o gráfico projeta para o relógio de SP só no
desenho (`chart-time.ts`, a técnica que a documentação do Lightweight Charts recomenda, já que ele não tem fuso).

**Cursor da XP no “último candle”.** Gravação 2 (16:13–16:20): mesmo com a intenção de parar no último candle, a linha
vertical da XP ficou ~2 posições à direita dele (quadro ampliado 16:15:29: último candle sob a marca 16:15, cursor no
vazio ⇒ rótulo 16:16/16:17; 16:16:58 ⇒ 16:18). Na XP o último candle fica colado na escala de preço, então o vazio é
fácil de atingir. Com o cursor SOBRE candles: XP 15:45, 15:55, 16:01, 16:02, 16:07; JFA 15:47, 15:48, 15:51, 15:53,
15:56, 16:02, 16:07, 16:10 (comparador: JFA 8/8 no deslocamento 0; XP 4/5 — abaixo).

**Diferença real de feed (XP × MT5).** XP 15:55 = Abr **13,27** · Máx 13,28 · Mín 13,27 · Fch 13,28 (lido em 3 quadros);
MT5 15:55 = Abr **13,28** (doji). Negócios do MT5: 1º do minuto 15:55:10.629 a 13,28; às 15:55:10.675 dois negócios no
MESMO milissegundo, 13,28 e 13,27. Nenhum vizinho ±2 min tem o OHLC da XP. Classificação: **diferente por feed** (ordem
ou composição dos negócios no 1º instante do minuto); a causa exata exige os negócios da XP (não acessíveis). Prova de
que XP e MT5 **não** são idênticos no nível de negócio, embora coincidam em 13 de 14 candles do BBDC3 com rótulo comparados (gravação 1: 9/9; gravação 2: 4/5).

**Janela visível (observação no quadro de 16:14:30, mesma resolução).** XP: ~8 px por candle, janela ≈ 13:05 → 16:16
(último candle 16:14 + ~2 posições vazias). JFA: ~6 px por candle, janela ≈ 13:15 → 16:22 (último 16:14 + 6 posições
vazias, `rightOffset: 6`). Mesmo pregão e mesmo tempo gráfico; as bordas diferem por largura útil, zoom padrão e folga
à direita — não por horário. Os candles dentro da janela são os mesmos (comparador). Precisão da leitura: ±1 min.

**Lacuna de 03/11 (medido).** MT5 tem 60 candles do BBDC3 (10:09–11:08) e 66 do BBDC3F (10:03–11:08) que o banco não
tem; “126” = 60 + 66 (soma dos dois mercados); “69” = minutos de relógio 10:00–11:09. Todos os candles de 03/11 foram
gravados em 10/11 11:08:22 (1ª execução do coletor, carga de 7 dias ⇒ janela começou em 03/11 11:08:22). A conferência
pós-pregão só confere o último pregão na 1ª vez, então nunca alcança 03/11. Lacuna de COLETA, não falta de negócio.
Recuperar = gravar no banco real (aguarda autorização; ferramenta read-only `pnpm bars:check 7` mostra o mesmo).

**Precedência das fontes (DR-04, intencional).** Vence o negócio mais recente pelo horário do EVENTO
(`market_timestamp`), nunca pelo recebimento; FAKE nunca fora de dev; MANUAL só vence se o horário digitado for mais
novo que o último negócio do MT5 (ou seja, MT5 parado/atrasado) e aparece sempre como “Manual · informado por você:
dd/mm hh:mm” (teste `portfolio.spec.ts:29`) — nunca como MT5. A tela Ativo só mostra procedência de MT5.

**Biblioteca de gráfico (Lightweight Charts 5.2.1): manter.** Precisão temporal: segundos UTC, sem fuso nativo — a
projeção isolada em `chart-time.ts` resolve (testes de fronteira, virada de hora/pregão, paridade com o fuso IANA em
2026). Eixo: `tickMarkFormatter`/`timeFormatter` próprios. Crosshair: `subscribeCrosshairMove` dá o candle exato; no
vazio à direita não há candle e o cabeçalho fica no último real (comportamento melhor que o da XP). Atualização
incremental: `update` só na cauda. Candle em formação: acompanha (E2E). Zoom/folga: `rightOffset` configurável.
Testabilidade: E2E por cabeçalho/leitor de tela (o canvas não é legível — o rótulo do eixo é coberto por teste unitário).
Defeito encontrado foi da IMPLEMENTAÇÃO (“Object is disposed”, ordem de limpeza no React), corrigido; nenhuma limitação
intrínseca impede requisito do JFA. Licença Apache-2.0 com atribuição (rodapé “gráfico TradingView Lightweight Charts”).

**BBDC3F resolvido (gravação 3, 16:28–16:32).** XP 15:57, 16:05, 16:20, 16:27 e JFA 16:12: cada rótulo bate com o MT5 do
MESMO minuto em OHLC **e** volume, com correspondência única entre 15:30 e 16:33 (outros 2 quadros da XP sem rótulo:
16:25 e 16:26). XP e JFA rotulam o fracionário pelo início do minuto. O “Vol” da XP no fracionário é o volume do candle
sobre um candle e o total de negócios do dia (4,69K) no vazio.

## 9. Correções e decisões da consolidação (TDD; vermelho comportamental antes do verde)

| Item | Antes | Depois | Prova |
|---|---|---|---|
| P1 conferência pós-pregão | regravava divergentes sem guardar o valor anterior; registro gravado depois e em separado | `corrections` (antes/depois/campos) no `job_runs.details`, registro + regravação numa transação; falha ⇒ nada muda, refaz em 10 min; sem migration | domínio 3, worker 2, integração 3 (bbdc_test); mutação “sem transação” derruba o rollback |
| P1 “Resultado total” | rótulo dizia “total”, número só não realizado | “Resultado não realizado” (Início e Posição; decisão do investidor) | portfolio.spec / position.spec |
| P2 chip da posição | “75 C R$ x” sem data, inclusive fora do pregão | “75 C · 10/11” quando o pregão do resultado não é o de hoje (texto do leitor de tela idem) | asset.spec com relógio controlado (12/11 × 10/11) |
| P2 precedência MANUAL × MT5 | — | intencional (DR-04): evento mais recente; MANUAL sempre rotulado “informado por você” | portfolio.spec:29 |
| P2 horários estimados | virada 21:50 observada em prints; MT5 sem atraso declarado ⇒ 0 s só na classificação interna (não exibido) | **PROPOSTA** dica na tela sobre a referência depois do pregão | — |
| P3 dois cálculos do horário de SP | −3 fixo (domínio/gráfico) × IANA (`format.ts`) | sem mudança: teste prova paridade nas 8.760 horas de 2026; documenta divergência em jan/2019 | chart-time.test (mutação −2 h derruba 7/7) |

**Conferência das 18:30 de hoje:** o worker do `pnpm dev` recarregou com o código novo; a conferência AUTOMÁTICA (que já
existia) roda com ele. Os candles são tratados como antes; a diferença é guardar o antes/depois e gravar tudo junto.
