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

**Independência:** quem implementou não revisa (CLAUDE.md §Subagentes). Cada revisor começa com contexto novo. **Isolamento técnico:** só o `independent-reviewer` (`Read, Grep, Glob`) é só leitura por configuração. O `security-reviewer` não tem Edit/Write, mas tem Bash; `solution-architect`, `product-analyst` e `qa-e2e-engineer` têm Edit/Write. Nesses, o modo revisão é **instrução, não bloqueio técnico** (§11).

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
| Qualquer código | skill `code-review` (2 subagentes: Standards + Spec), sempre. Prefira o agente `independent-reviewer` (só leitura por configuração) para os dois eixos; o diff vai no pedido, porque ele não tem shell |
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
5. **Triagem** pelo Claude Code: todo achado nasce `aberto` e termina em `corrigido`, `rejeitado_com_evidencia`, `debito_aceito` (P2/P3, ou P1 com aceite do investidor) ou `divergencia`, que vai ao investidor. Esse é o vocabulário de **status** (§8.4). P0/P1 corrigidos com teste vermelho → verde.
6. **Relatório:** preencher o [modelo](../../specs/review/TEMPLATE.md).
7. **Pacote externo** (quando o §4 pedir): o investidor leva ao ChatGPT o relatório + o diff sanitizado (§8).
8. **Retorno do ChatGPT:** `pnpm review:check` valida a resposta e a triagem segue o passo 5 com o mapeamento do §8.4. A decisão `rejeitado_por_evidencia` e a de `ja_conhecido` sobre achado com status final não geram trabalho. Já `ja_conhecido` sobre achado `aberto` continua pendente.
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

Desde a ETAPA 3 o pacote é montado por `pnpm review:packet` (§8.5), que aplica a sanitização testada e **recusa** o pacote na dúvida (fail-closed). O investidor confere o `MANIFESTO.sha256` e leva os anexos ao ChatGPT manualmente: nada é enviado automaticamente.

### 8.2 Saída (o que o ChatGPT devolve) — uma entrada por achado
Contrato JSON: `$defs/response` de [audit.v1.schema.json](../../specs/review/schema/audit.v1.schema.json), documentado em [schema/README.md](../../specs/review/schema/README.md).

| Campo | Conteúdo |
|---|---|
| `id` | Identificador do auditor (ex.: `GPT-1`) |
| `fingerprint` + `fingerprintInput` | Pelo §8.3; achado já conhecido reutiliza a fingerprint e a entrada do pacote |
| `severity` | `P0` · `P1` · `P2` · `P3` |
| `nature` | `defeito_comprovado` · `risco_potencial` · `melhoria_opcional` |
| `file` / `line` | Caminho relativo exportado no pacote e linha no commit analisado (`null` se não couber) |
| `evidence` | Trecho do diff, regra citada (arquivo + seção) ou log do pacote |
| `failureScenario` | Entrada/estado ⇒ resultado errado |
| `recommendation` | Correção sugerida |
| `rule` | (opcional) regra documentada que o achado cita |
| `decision` | `novo` · `ja_conhecido` · `rejeitado_por_evidencia` · `divergencia` (§8.4) |
| `contestsDecision` | (opcional) `LD-NNN` que o achado **contesta**; contra decisão `Aceito` exige `newFact` |
| `newFact` | `{ description, reference }`: obrigatório para contestar decisão protegida ou para divergir de status final; a referência não pode repetir a evidência anterior |

Fecha com `verdict` (§3), `blockers` (exatamente os P0/P1 em aberto) e `optionalImprovements`. Não há campo de autorização.

### 8.3 Identificadores estáveis
- **Hash do diff:** sha256 da saída de `git diff` com opções fixas (`--binary --full-index --no-renames -U3 --diff-algorithm=myers`, prefixos `a/` e `b/`, `core.quotePath=false`, arquivo de ordem vazio), igual em qualquer configuração Git. O `build-packet` registra o comando exato em `packet.diff.command`, o hash completo em `fullSha256` e o hash do que foi exportado em `exportedSha256`. Árvore não commitada não vira pacote: commit local antes, conforme o CLAUDE.md.
- **Fingerprint de achado:** primeiros 12 hex de `sha256("fp1|<categoria>|<caminho>|<símbolo>")`, em UTF-8, com normalização determinística:
  - **categoria e símbolo:** NFKD, sem marcas diacríticas, minúsculas; todo trecho fora de `[a-z0-9]` **ASCII** vira um espaço (letras sem decomposição ASCII, como ł, ø, ß ou cirílico, somem; o PROMPT traz o trecho Python equivalente);
  - **caminho:** NFC, `/`, relativo, sem `./`, `..` nem unidade do Windows, maiúsculas mantidas.
  - **A linha fica fora.** O mesmo defeito mantém a fingerprint entre rodadas e sistemas operacionais. Detalhes e valor de referência: [schema/README.md](../../specs/review/schema/README.md#fingerprint-protocolo-83).

### 8.4 Status × decisão (mapeamento único)
- **`status`** é o ciclo de vida do achado, gravado **pelo executor**: `aberto` → `corrigido` | `rejeitado_com_evidencia` | `debito_aceito` | `divergencia`.
- **`decision`** é a classificação **do auditor** na resposta e nunca substitui o status.

| `decision` | Condição | Efeito no status |
|---|---|---|
| `novo` | fingerprint inédita | `aberto` |
| `ja_conhecido` | fingerprint conhecida | nenhum |
| `rejeitado_por_evidencia` | fingerprint conhecida; o auditor concorda que a evidência refuta o achado | `rejeitado_com_evidencia` |
| `divergencia` | fingerprint conhecida; `newFact` obrigatório contra `corrigido`, `rejeitado_com_evidencia` ou `debito_aceito` | `divergencia` ⇒ investidor (§10) |

Conta como "em aberto" no veredito:
- `novo`;
- `divergencia`;
- `ja_conhecido` de um achado que já estava `aberto` ou `divergencia`;
- achado conhecido em aberto que o auditor **não citou**.

### 8.5 Ferramentas locais (ETAPA 3)
- `pnpm review:packet`: monta o pacote **fora** do repositório (`../BBDC_REVIEWS/<AAAA-MM-DD>-<slug>/`) com `packet.json`, `diff.patch`, `PROMPT.md`, uma cópia do schema e o `MANIFESTO.sha256`. Ele:
  - confere o sha256 de cada log de teste;
  - exige a lista local `../BBDC_REVIEWS/.denylist` ou a dispensa explícita `--no-denylist`, registrada no pacote;
  - recusa arquivos proibidos, conteúdo sensível, pacote vazio, a mesma fingerprint em duas fontes e a 3ª rodada sem autorização;
  - consulta o **histórico local**: os `packet.json` das subpastas diretas de `../BBDC_REVIEWS`. Recusa o mesmo diff já auditado e rodada menor ou igual à última do histórico para o mesmo commit-base. Apagar uma pasta do histórico burla essa checagem; ela é proteção de processo, não de segurança.
- `pnpm review:check`: confere o manifesto e valida a resposta contra o schema e contra o pacote, aplicando §2, §3, §8.4 e §9. Só lê arquivos. O exit 0 significa "resposta válida", **nunca** autorização.
- `pnpm test:review`: testes das duas ferramentas, sobre repositórios Git sintéticos.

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

- **Isolamento técnico dos revisores:**
  - O campo `tools:` do agente é uma lista de permissão aplicada pelo Claude Code. Isso foi comprovado no piloto de 12/11/2026: o `security-reviewer` não recebeu Write, Edit nem ferramentas de rede.
  - O revisor isolado é o `independent-reviewer` (`tools: Read, Grep, Glob`: sem edição, sem shell, sem rede). Verificado em execução em 12/11/2026: o agente recebeu só `Read`, `Grep` e `Glob` (mais a ferramenta interna de devolver o relatório) e não conseguiu gravar arquivo nem rodar shell. A lista de agentes foi recarregada durante a própria sessão, depois de alguns minutos.
  - `security-reviewer` mantém o Bash, que é uma porta de escrita (o próprio agente confirmou). `solution-architect`, `product-analyst` e `qa-e2e-engineer` têm Edit/Write. Nesses quatro, o "modo revisão" é instrução, não isolamento.
- **Mesmo modelo:** os revisores locais compartilham pontos cegos. O ChatGPT é a única fonte de diversidade de modelo.
- **Sem trava técnica** de push, `reset`, `--aplicar` ou `db:revert`. Não há `.claude/settings.json`, hooks, CI nem `.github/` no projeto: as proibições dependem do texto.
- **Sanitização heurística:** a varredura de conteúdo pega formatos conhecidos e a lista local, mas não reconhece "valor financeiro real" nem um nome que não esteja na lista. O controle é a exclusão dos documentos sensíveis mais a conferência humana antes de enviar.
- **Sem automação de envio:** a ponte com o ChatGPT continua sendo o investidor. Isso é decisão, não falta: não há API paga.

## 12. Encerramento de uma auditoria

Encerrada quando:
- (a) todos os achados têm status final (`corrigido`, `rejeitado_com_evidencia`, `debito_aceito` ou decisão do investidor);
- (b) o veredito do §3 está registrado;
- (c) os testes das correções têm saída real;
- (d) o relatório está salvo conforme a [política de armazenamento](../../specs/review/reports/README.md);
- (e) as autorizações operacionais pendentes foram **perguntadas à parte**, nunca deduzidas do veredito.

Uma auditoria encerrada só reabre com fato novo (§9 regra 4).
