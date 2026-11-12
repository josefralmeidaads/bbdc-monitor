# Auditoria — <título curto da alteração>

> Modelo oficial. Regras de preenchimento: [protocolo de revisão](../../docs/agents/review-protocol.md). Salve a cópia preenchida conforme [reports/README.md](reports/README.md) (`reports/<AAAA-MM-DD>-<slug>.md`). Apague as linhas de instrução (`>`) ao preencher. Campo sem informação ⇒ “não informado”, nunca valor estimado.

## 1. Identificação

| Campo | Valor |
|---|---|
| Projeto | `josefralmeidaads/bbdc-monitor` |
| Branch | `<branch>` |
| Commit-base | `<sha curto>` — `<assunto do commit>` |
| Commit analisado | `<sha curto>` (ou “árvore de trabalho sobre `<sha>`, não commitada”) |
| Hash do diff (sha256) | `<hash>` — forma: `git diff --binary <base> <head>` / árvore de trabalho + não rastreados |
| Rodada de auditoria externa | `1` / `2` / `3 (autorizada pelo investidor em <data>)` |
| Relatório anterior | `reports/<arquivo>.md` ou “nenhum” |
| Data/hora (São Paulo) | `<dd/mm/aaaa hh:mm>` |
| Autor do relatório | Claude Code (agente principal) |

## 2. Objetivo da alteração
<1–3 frases: o que muda e por quê.>

## 3. Ticket e requisitos
- Ticket: [`<NN>`](../tickets/issues/<arquivo>.md) — status `<status>`
- Requisitos / critérios de aceite: `RF-xx`, `RNF-xx`, `CA-…`

## 4. Arquivos modificados
> Saída de `git diff --stat <base> <head>`. Marque os arquivos de área sensível (dinheiro, livros, migrations, auth, segredos, provedores).

```
<diff --stat>
```

## 5. ADRs, DRs e decisões protegidas afetados
| Referência | Como é afetada | Respeitada? |
|---|---|---|
| ADR-00xx / DR-xx / LD-NNN | <toca, estende, contradiz> | sim / não (⇒ achado) |

## 6. Testes executados
> Só com saída real. O log bruto fica fora do repositório; aqui vão o resumo e o hash.

| Comando | Exit | Resultado | Início–fim | Commit / árvore | sha256 do log |
|---|---|---|---|---|---|
| `pnpm test` | 0 | `N/N` | hh:mm–hh:mm | `<sha>` | `<hash>` |

## 7. Testes não executados
| Comando | Motivo | Risco de não executar | Já comprovado em (commit/log) |
|---|---|---|---|
| `pnpm test:integration` | <ex.: sem PostgreSQL no worktree isolado> | <baixo/médio/alto + por quê> | `<sha>` / `<hash>` ou “—” |

## 8. Evidências
> Só caminhos e hashes. Capturas com dados reais, prints da XP e dumps ficam fora do Git ([política](reports/README.md)).

| Evidência | Local (fora do repo, se real) | sha256 / manifesto |
|---|---|---|

## 9. Achados
> Escala e campos: [protocolo §2](../../docs/agents/review-protocol.md#2-gravidade-escala-única). Fingerprint: [§8.3](../../docs/agents/review-protocol.md#83-identificadores-estáveis). Sem evidência ⇒ vai para “Observações”, sem gravidade.

| ID | Fingerprint | Grav. | Natureza | Arquivo:linha | Evidência | Cenário de falha | Recomendação | Origem | Status |
|---|---|---|---|---|---|---|---|---|---|
| R-1 | `<12 hex>` | P0–P3 | defeito_comprovado / risco_potencial / melhoria_opcional | `path:NN` | <trecho/regra/log> | <entrada ⇒ erro> | <correção> | code-review Standards / Spec / security-reviewer / solution-architect / ChatGPT | aberto / corrigido / rejeitado_com_evidencia / debito_aceito |

### 9.1 Achados de rodadas anteriores
| Fingerprint | Rodada | Status | Evidência do status (commit, teste, decisão) |
|---|---|---|---|

### 9.2 Observações (sem gravidade)
- <pontos sem evidência suficiente, para acompanhamento>

## 10. Divergências entre revisores
| Fingerprint | Posição A (quem) | Posição B (quem) | Evidência de cada lado | O que resolveria | Encaminhamento |
|---|---|---|---|---|---|
| | | | | teste / medição / documento | resolvido por evidência / investidor (seleção em <data>) |

## 11. Decisões protegidas preservadas
> IDs do [registro](locked-decisions.md) que a alteração ou os revisores tocaram, e como foram preservados. Contestação só no formato “Contradiz LD-NNN porque <fato novo>”.

| LD | Preservada? | Observação |
|---|---|---|

## 12. Recomendação final
**Veredito:** `APROVADO` | `APROVADO COM RESSALVAS` | `BLOQUEADO`

- Bloqueios abertos (P0/P1): <lista ou “nenhum”>
- P1 aceitos pelo investidor: <fingerprint · data · ticket> ou “nenhum”
- Débitos registrados (P2/P3): <lista + onde ficaram registrados>
- Melhorias opcionais: <lista>

> O veredito é técnico e **não** autoriza nenhuma ação da seção 13.

## 13. Autorizações — exclusivas do investidor
> Preenchido só pelo investidor, ou transcrito de uma resposta dele com data e meio (seleção/chat). Agente não marca.

| Ação | Autorizada? | Data/hora | Registro |
|---|---|---|---|
| Commit local | ☐ | | |
| Push | ☐ | | |
| Merge | ☐ | | |
| Deploy | ☐ | | |
| Migration no `bbdc_dev` | ☐ | | |
| Escrita/manutenção no banco real | ☐ | | |
