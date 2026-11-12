# ADR-0006 — Proveniência e frescor obrigatórios em toda cotação

- **Status:** Aceito — formalizado pelo investidor em 12/11/2026 (ETAPA 2.1 do [protocolo de revisão](../../docs/agents/review-protocol.md); registro LD-043). Antes: Proposto desde 09/11/2026, embora já aplicado como “decisão imutável” do `CLAUDE.md`. Regras, histórico e adendos abaixo sem alteração.
- **Data:** 09/11/2026
- **Arquivo exigido pelo briefing §11.2:** `specs/adr/ADR-market-data-provenance.md`

## Contexto
A investigação XP mostrou que telas sem rótulo de atraso induzem a percepção de “tempo real” sem evidência. Este app deve fazer o oposto: cada preço carrega sua origem e idade.

## Decisão
1. **Nenhuma cotação existe sem proveniência.** O contrato `Quote` (ver [050](../050-api-contracts.md)) exige `symbol`, `market` (`LOTE_PADRAO` | `FRACIONARIO`), `priceType`, `source{name, plan, termsUrl, declaredDelaySeconds}`, `marketTimestamp` (nullable), `timestampSemantics`, `receivedAt`, `dataQuality`, `isRealtimeVerified`.
2. `marketTimestamp` ausente ⇒ UI mostra **“NÃO INFORMADO”** (nunca `0s`) e `dataQuality = INDISPONIVEL` para fins de decisão.
3. `isRealtimeVerified = true` **somente** com contrato de tempo real registrado em configuração **e** atraso medido ≤ 5 s. Com fontes gratuitas é sempre `false`; o estado `AO_VIVO_VERIFICADO` existe no contrato, mas é inalcançável no MVP.
4. BBDC3 (lote padrão) marca a posição. BBDC3F aparece separado, rotulado “fracionário — liquidez e último negócio podem diferir”. Nunca misturar os dois sem identificação.
5. Mudança visual sem mudança de `marketTimestamp` não renova o frescor (o relógio de idade continua contando).
6. Snapshots fora de ordem (`marketTimestamp` anterior ao último aceito) são persistidos para auditoria, mas **não** substituem o “último preço elegível”.
7. `marketTimestamp` no futuro além da tolerância de relógio (60 s) ⇒ rejeitado como `INVALID_PAYLOAD`.
8. Recomendações `AVALIAR_COMPRA`/`AVALIAR_VENDA` exigem `dataQuality ∈ {ULTIMO_FECHAMENTO, ATRASADO}` **e** base de regra compatível (ver DR-10); caso contrário, `DADOS_INSUFICIENTES`.


**Adendo 10/11/2026 (ticket 40):** o fracionário (BBDC3F) continua série própria (preço, abertura, máxima, mínima), mas a **variação do dia é contra o fechamento anterior do lote padrão**, que é o preço de referência da B3 (assim mostram a corretora e o MT5). Isso não mistura preços: a posição e o resultado do dia seguem só pelo lote padrão.
## Consequências
- Painel “Transparência da cotação” obrigatório (RF-08).
- Testes TDD listados em [090](../090-test-strategy-and-e2e-evidence.md) §3.
