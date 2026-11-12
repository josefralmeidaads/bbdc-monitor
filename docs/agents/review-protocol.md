# Protocolo de revisão e auditoria (Claude Code · revisores locais · ChatGPT · investidor)

**Versão:** 1 (ETAPA 2, 12/11/2026) · **Alcance:** documental. Nada aqui está automatizado. Não há hook, CI nem chamada à API da OpenAI; o ChatGPT recebe e devolve os pacotes **pelas mãos do investidor**.

Complementa o [CLAUDE.md](../../CLAUDE.md) (regras do projeto, que prevalecem em caso de conflito) e a [spec 090](../../specs/090-test-strategy-and-e2e-evidence.md) (testes e Definition of Done). Peças relacionadas:
- [Registro de decisões protegidas](../../specs/review/locked-decisions.md): entrada obrigatória de todo revisor.
- [Modelo do relatório](../../specs/review/TEMPLATE.md).
- [Política de armazenamento dos relatórios](../../specs/review/reports/README.md).

---

## 1. Papéis

| Papel | Faz | Não faz |
|---|---|---|
| **Claude Code (agente principal, executor)** | Implementa o que foi autorizado; escolhe o agente especialista; roda testes proporcionais ao risco; guarda a saída real; monta o relatório e o pacote; faz a triagem dos achados; atualiza ticket/handoff quando apropriado | Aplicar achado externo sem triagem; commit fora do que o CLAUDE.md já permite; push, merge, deploy, migration ou escrita no banco real sem autorização específica; revisar a própria implementação como “revisor independente” |
| **Agentes implementadores** (`backend-domain-engineer`, `frontend-ui-engineer`, `market-data-engineer`, `devops-engineer`, `qa-e2e-engineer`) | Implementam a fatia delegada com TDD (skill `tdd`) nos seams acordados | Revisar o que eles mesmos implementaram |
| **Revisores locais** (skill `code-review` — subagentes Standards + Spec; `security-reviewer`; `solution-architect` em **modo revisão**; `product-analyst` para rastreabilidade) | Leem o diff, o registro de decisões e as evidências; reportam achados P0–P3 com evidência | Editar arquivos; repetir a implementação; reabrir decisão protegida sem fato novo; transformar preferência em achado |
| **ChatGPT (auditor externo)** | Analisa o pacote sanitizado; confere coerência com ADRs, riscos e evidências; devolve achados no formato do §8.2, separando bloqueio de melhoria | Reabrir decisão protegida sem fato novo; exigir teste já comprovado sem justificativa (§9 regra 6); receber dados fora do pacote sanitizado |
| **Investidor (autoridade final)** | Autoriza mudanças sensíveis, custos, cadastros, integrações, push, merge, deploy, migration, escrita no banco e operações destrutivas; decide divergências que a evidência não resolve; aceita formalmente um P1 | — |

**Independência:** quem implementou não revisa (CLAUDE.md §Subagentes). Cada revisor começa com contexto novo. **Limitação atual:** só o `security-reviewer` não tem ferramentas de edição; `solution-architect` e `product-analyst` têm Edit/Write e o modo revisão é **instrução, não bloqueio técnico** (§11).

## 2. Gravidade (escala única)

| Nível | Quando | Equivale a |
|---|---|---|
| **P0** | Perda de dados; erro financeiro material; exposição de segredo/PII; violação de proibição (XP, ordens, Prisma, credencial); escrita não autorizada no banco real | Crítico |
| **P1** | Regressão funcional; ADR ou decisão protegida violados; contrato quebrado; falta de teste obrigatório ([spec 090 §3](../../specs/090-test-strategy-and-e2e-evidence.md)) | Alto |
| **P2** | Débito técnico; duplicação; cobertura não crítica | Médio |
| **P3** | Melhoria cosmética ou opcional | Baixo |

Todo achado declara também a **natureza**:
- **Defeito comprovado:** reproduzido ou demonstrado por teste, log, diff ou medição.
- **Risco potencial:** cenário plausível, sem reprodução.
- **Melhoria opcional:** não é defeito.

Risco potencial não passa de **P1** sem reprodução. Melhoria opcional é sempre **P3**, salvo quando corrige violação documentada.

**Campos obrigatórios de um achado:** ID, fingerprint (§8.3), gravidade, natureza, arquivo:linha, evidência (trecho do diff, saída de comando, regra citada com arquivo), cenário de falha (entrada/estado ⇒ resultado errado), recomendação. **Sem evidência não há achado.** O que não tem evidência vai para “Observações”, sem gravidade.

## 3. Veredito técnico × autorização operacional

| Veredito | Condição |
|---|---|
| **BLOQUEADO** | P0 aberto; ou P1 não resolvido; ou teste obrigatório ausente sem justificativa aceitável |
| **APROVADO COM RESSALVAS** | Só P2/P3 abertos; ou P1 formalmente aceito pelo investidor, com registro no relatório e ticket |
| **APROVADO** | Critérios atendidos, nenhum bloqueio aberto |

**O veredito é técnico.** Ele **nunca** autoriza commit, push, merge, deploy, migration, backfill, estorno, lançamento ou escrita no banco. Essas autorizações ficam numa seção separada do relatório, preenchida **só pelo investidor** (ou transcrita de uma resposta dele, com data). Agente que marcar autorização no lugar do investidor gera um P0 de processo.

## 4. Quando auditar (proporcional ao risco)

| Tipo de alteração | Revisão local | Relatório | Auditoria externa (ChatGPT) |
|---|---|---|---|
| Regra financeira, livros, DR-xx, migration, script que escreve no banco, auth/sessão/CSRF/CSP, segredos, provedores e tempo de mercado, contratos da API | Obrigatória (`code-review` + revisor da área, §5) | Obrigatório | Recomendada; obrigatória quando houver P0/P1 corrigido ou divergência entre revisores |
| Feature de UI, refatoração com comportamento coberto por teste, novo E2E | `code-review` | Obrigatório | Opcional (o investidor decide) |
| Documentação, textos, cosmético, configuração não executável | Opcional | Opcional | Não |
| Bloco de commits antes de push/merge | Revisão do bloco (como a da sessão 20) | Obrigatório | Recomendada |

Momento: **depois** dos testes da fatia e **antes** de declarar o ticket concluído. Nunca antes de haver saída real dos testes.

## 5. Seleção de revisores

| Área tocada pelo diff | Revisores |
|---|---|
| Qualquer código | skill `code-review` (2 subagentes: Standards + Spec), sempre |
| Auth, sessão, CSRF, CSP/headers, segredos, dependências, proibições (XP, ordens, scraping), exposição da carteira | `security-reviewer` |
| ADRs, contratos (Zod/OpenAPI), fronteiras de módulo, novas dependências | `solution-architect` em **modo revisão** |
| Requisitos e critérios de aceite, rastreabilidade requisito → ticket → teste | `product-analyst` (só leitura por instrução) |
| Cobertura de testes de uma fatia que outro agente implementou | `qa-e2e-engineer` (só leitura por instrução, quando não for o autor dos testes) |

Todo prompt de revisor inclui:
- o comando do diff (`git diff <base>...<head>`) e a lista de commits;
- o caminho do [registro de decisões protegidas](../../specs/review/locked-decisions.md);
- os IDs dos achados anteriores com status;
- a escala do §2;
- a instrução “não editar arquivos”.

## 6. Fluxo

1. **Autorização:** o investidor aprova escopo e critérios de aceite (seleção, com a opção recomendada).
2. **Implementação:** agente especialista + `tdd`. O Claude Code integra.
3. **Testes proporcionais:** guardar para cada suíte: comando, exit code, contagem, horário, commit e sha256 do log (§7).
4. **Revisão local:** revisores do §5 em paralelo, contexto novo, só leitura.
5. **Triagem** pelo Claude Code: cada achado vira `corrigido`, `rejeitado_com_evidencia`, `debito_aceito` (P2/P3, ou P1 com aceite do investidor) ou `divergencia`. P0/P1 corrigidos com teste vermelho → verde.
6. **Relatório:** preencher o [modelo](../../specs/review/TEMPLATE.md).
7. **Pacote externo** (quando o §4 pedir): o investidor leva ao ChatGPT o relatório + o diff sanitizado (§8).
8. **Retorno do ChatGPT:** triagem pelo mesmo critério do passo 5. Achado “já conhecido” ou “rejeitado com evidência” não gera trabalho.
9. **Divergências** não resolvidas por evidência vão ao investidor (§10).
10. **Encerramento** (§12): veredito final. As autorizações operacionais são pedidas **à parte**.

## 7. Evidência de teste

- **Saída real ou nada:** teste sem saída real não conta como executado (CLAUDE.md §Qualidade).
- **Registro de cada execução no relatório:** comando · exit code · resultado (ex.: `464/464`, `234 + 4 pulados`) · início/fim · commit (e “árvore com alterações não commitadas”, quando for o caso) · sha256 do log bruto.
- **Onde fica o log bruto:** fora do repositório ([reports/README.md](../../specs/review/reports/README.md)). O relatório versionado só traz o resumo e o hash.
- **Testes não executados:** listados com o motivo. Exemplos: “integração não roda sem PostgreSQL no worktree isolado”, “ponte MT5 não mexida”.
- **Falha de ambiente** (ex.: caminho de 260 caracteres no Windows) é registrada como ambiente, com a repetição que passou, nunca como verde.

## 8. Contrato do pacote de auditoria externa

### 8.1 Entrada (o que o ChatGPT recebe)
1. Projeto, branch, commit-base, commit analisado e **sha256 do diff** (§8.3).
2. Diff **sanitizado**: nunca `.env`, dumps, conteúdo de `../BBDC_BACKUPS`, prints ou dados da conta XP, nome/número de conta, tokens, cookies, CSRF ou chaves.
3. Decisões protegidas relevantes (IDs + uma linha cada, do registro).
4. Testes executados e não executados (§7), com hashes dos logs.
5. Relatório dos revisores locais (achados e status).
6. Achados anteriores desta alteração, com fingerprint e status.
7. Instrução fixa: “Responda no formato do §8.2. Não reabra decisões protegidas nem achados `rejeitado_com_evidencia` sem fato novo identificável. Não peça reexecução de teste cujo escopo não mudou desde o log.”

Enquanto não houver ferramenta de sanitização testada (ETAPA 3), o pacote é montado e conferido **manualmente** pelo Claude Code e pelo investidor antes de sair da máquina.

### 8.2 Saída (o que o ChatGPT devolve) — uma entrada por achado
| Campo | Conteúdo |
|---|---|
| `id` | Identificador do auditor (ex.: `GPT-1`) |
| `fingerprint` | Pelo §8.3, ou a fingerprint existente quando for achado já conhecido |
| `severity` | `P0` · `P1` · `P2` · `P3` |
| `nature` | `defeito_comprovado` · `risco_potencial` · `melhoria_opcional` |
| `file` / `line` | Caminho relativo e linha no commit analisado |
| `evidence` | Trecho do diff, regra citada (arquivo + seção) ou log do pacote |
| `failure_scenario` | Entrada/estado ⇒ resultado errado |
| `recommendation` | Correção sugerida |
| `decision` | `novo` · `ja_conhecido` · `rejeitado_por_evidencia` · `divergencia` |
| `new_fact` | Obrigatório quando tocar decisão protegida ou achado rejeitado: o fato novo identificável; senão vazio |

Fecha com o veredito proposto (§3), separando bloqueios de melhorias opcionais. O formato JSON equivalente será definido na ETAPA 3, com os mesmos campos.

### 8.3 Identificadores estáveis
- **Hash do diff:** `git diff --binary <base> <head> | sha256sum`. Para árvore não commitada: `git diff --binary <base>` mais a lista de arquivos não rastreados (declarar no relatório qual forma foi usada).
- **Fingerprint de achado:** primeiros 12 hex de `sha256("<regra ou categoria>|<arquivo>|<símbolo ou resumo normalizado em minúsculas>")`. **A linha fica fora** (muda a cada edição). O mesmo defeito mantém a fingerprint entre rodadas.

## 9. Política contra ciclos repetitivos

1. **No máximo 2 rodadas** de auditoria externa por alteração (mesmo ticket/escopo).
2. **3ª rodada só com autorização do investidor**, registrada no relatório.
3. **Achado `rejeitado_com_evidencia` não volta** sem fato novo.
4. **Fato novo é identificável:** commit, log com hash, medição com horário, documento (nota de corretagem, ADR, print com data) **que não estava no pacote anterior**. Argumento ou preferência não é fato novo.
5. **Mesmo diff, mesmo hash ⇒ sem nova auditoria.** Vale o relatório anterior.
6. **Teste comprovado não se repete** se nenhum arquivo no escopo da suíte mudou desde o commit do log (`git diff --stat <commit-do-log> <head> -- <caminhos da suíte>` vazio). Repetir exige justificativa escrita.
7. **P2 e P3 não abrem ciclo obrigatório:** viram débito no ticket/handoff.
8. **Divergência sem resolução objetiva vai ao investidor** (§10), sem nova rodada entre agentes.
9. **Toda recomendação separa** defeito comprovado, risco potencial e melhoria opcional (§2).
10. **Ninguém reescreve uma decisão `Aceito`** do [registro](../../specs/review/locked-decisions.md) por preferir outra abordagem. Contestação = “Contradiz LD-NNN porque <fato novo>” → decisão do investidor.
11. **Nenhum agente aciona outro automaticamente** fora do fluxo do §6. O ChatGPT não dispara o Claude Code e vice-versa: cada passagem tem o investidor no meio.

## 10. Divergências

Registradas na tabela do relatório: achado (fingerprint) · posição de cada revisor · evidência de cada lado · o que resolveria (teste, medição, documento) · quem decide.

Ordem de resolução:
1. **Evidência objetiva:** teste, medição, documento. Se um lado tem evidência e o outro não, prevalece a evidência.
2. **Experimento barato:** um teste vermelho, uma consulta só de leitura ou uma medição, quando resolver.
3. **Investidor:** pergunta por seleção (`AskUserQuestion`), com a opção recomendada e as consequências de cada uma. A resposta vai para o relatório e, se for decisão duradoura, para o registro (ID novo).

## 11. Limitações conhecidas (não declarar o contrário)

- **Isolamento dos revisores é por instrução.** `solution-architect`, `product-analyst` e `qa-e2e-engineer` têm Edit/Write; o “modo revisão” não remove essas ferramentas. Só o `security-reviewer` é só leitura por configuração (Bash continua disponível, limitado por instrução).
- **Mesmo modelo:** os revisores locais compartilham pontos cegos. O ChatGPT é a única fonte de diversidade de modelo.
- **Sem trava técnica** de push, `reset`, `--aplicar` ou `db:revert`. Não há `.claude/settings.json`, hooks, CI nem `.github/` no projeto: as proibições dependem do texto.
- **Sem sanitizador testado:** o pacote externo é conferido à mão.
- **Sem automação de envio:** a ponte com o ChatGPT é o investidor.

## 12. Encerramento de uma auditoria

Encerrada quando:
- (a) todos os achados têm status final (`corrigido`, `rejeitado_com_evidencia`, `debito_aceito` ou decisão do investidor);
- (b) o veredito do §3 está registrado;
- (c) os testes das correções têm saída real;
- (d) o relatório está salvo conforme a [política de armazenamento](../../specs/review/reports/README.md);
- (e) as autorizações operacionais pendentes foram **perguntadas à parte**, nunca deduzidas do veredito.

Uma auditoria encerrada só reabre com fato novo (§9 regra 4).
