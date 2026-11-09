# EPIC-03 — Market data

Objetivo: cotações reais rotuladas, com proveniência, frescor, fallback e fechamento oficial. Requisitos: RF-05, RF-08, RF-16; ADR-0005, ADR-0006; spec 040; critério final 4.

## 07 · Frescor da cotação + painel Transparência (M-01) — P0 · 5 pts
**Entrega:** cada cotação na UI tem selo de qualidade e idade; o painel “Transparência da cotação” mostra fonte, ticker, mercado, tipo de preço, horários de negócio/coleta/tela, atraso e qualidade. Cenários do `FakeProvider` selecionáveis em dev.
**Bloqueado por:** 06.
**CA:**
- [ ] Timestamp ausente ⇒ “NÃO INFORMADO” (nunca “0s”).
- [ ] Os cinco estados aparecem conforme a tabela da spec 040 (inclusive “feed de 15 min recebido agora ⇒ ATRASADO”).
- [ ] BBDC3F separado com aviso de liquidez; não marca a posição.
- [ ] Mudança visual sem novo `marketTimestamp` não zera a idade.
**Testes (TDD):** `classifyFreshness` com todos os casos de 090 §3; integração `GET /quotes`; E2E do painel.

## 08 · Calendário B3 e status do mercado (M-04) — P0 · 3 pts
**Entrega:** a UI mostra “Aberto / Call de fechamento / Fechado / Sem pregão” a partir de uma configuração versionada de grade e feriados.
**Bloqueado por:** 02, 07.
**CA:**
- [ ] Grade 10h–17h55 + call até 18h vigente de 03/11/2026 a 14/03/2027; a outra grade testada.
- [ ] Feriados de 2026–2027 carregados de arquivo com fonte citada.
**Testes:** domínio com datas-limite (transição de grade, feriado, fim de semana).

## 09 · Coleta brapi pelo worker (M-03 / R-03) — P0 · 5 pts
**Entrega:** o worker coleta BBDC3 e BBDC3F a cada 15 min durante o pregão e 1× após o fechamento, persiste snapshots idempotentes e a UI passa a mostrar “brapi · Gratuito · ~30 min”.
**Bloqueado por:** 08 e **aprovação do investidor para criar conta/token na brapi**.
**CA:**
- [ ] Token só no servidor; ausente ⇒ worker não coleta e o health avisa.
- [ ] 429 respeita `Retry-After`; timeout/5xx ⇒ fallback `DESATUALIZADO`.
- [ ] Dois workers simultâneos ⇒ um snapshot por `(symbol, market, source, marketTimestamp)`.
- [ ] Relatório PoC (5 pregões): comportamento de `regularMarketTime` (negócio × atualização) e `timestampSemantics` definido.
- [ ] Consumo mensal projetado ≤ 25% da cota.
**Testes:** contrato do adapter com payloads gravados e sanitizados; integração com `FakeProvider` de erros; smoke real manual opcional.

## 10 · Fechamento oficial via COTAHIST (M-07) — P0 · 5 pts
**Entrega:** importação diária do arquivo oficial da B3 grava o fechamento de BBDC3 (lote) e BBDC3F (fracionário) como `ULTIMO_FECHAMENTO`/`B3_COTAHIST`; divergências com o provedor são registradas.
**Bloqueado por:** 02, 08.
**CA:**
- [ ] Parser validado contra o layout oficial (códigos de mercado confirmados).
- [ ] Reimportar o mesmo arquivo é no-op.
- [ ] Histórico de 6 meses importável para o gráfico.
**Testes:** parser com fixture de linhas reais públicas; integração idempotente.

## 17 · Tela do ativo (M-09) — P1 · 5 pts
**Entrega:** gráfico 1D/1S/1M/3M/6M (Recharts lazy) com faixas do plano, custo e fonte/atraso; tabela alternativa acessível; BBDC3F em série separada e opcional.
**Bloqueado por:** 10, 14.
**CA:**
- [ ] 1D sem intraday no plano gratuito ⇒ aviso explícito, sem interpolar.
- [ ] Sem overflow em 320 px; foco e leitura por teclado/leitor de tela.
**Testes:** E2E por viewport + axe.
