# Contrato de auditoria v1 (JSON)

Fonte única: [audit.v1.schema.json](audit.v1.schema.json). Ele é validado por `scripts/review/lib/schema.mjs`, que implementa só o subconjunto do JSON Schema usado aqui; qualquer palavra-chave desconhecida dá erro. Protocolo: [review-protocol.md](../../../docs/agents/review-protocol.md) §8.

| Definição | Quem escreve | Para quê |
|---|---|---|
| `$defs/input` | Executor (Claude Code) | Entrada do `build-packet.mjs`: objetivo, rodada, IDs de decisões, testes, revisões locais e achados anteriores |
| `$defs/packet` | `build-packet.mjs` | `packet.json` exportado: commits, hashes do diff, arquivos com motivo, decisões, testes conferidos e sanitização |
| `$defs/response` | Auditor externo (ChatGPT) | Resposta validada por `check-report.mjs`. **Não tem campo de autorização** |

Versionamento: `schemaVersion: "1"`. Mudança incompatível ⇒ arquivo novo `audit.v2.schema.json`; o v1 não é editado depois de usado num relatório.

## Estados: status × decisão (protocolo §8.4)

São dois vocabulários diferentes, com mapeamento explícito:

- **`status`**: ciclo de vida de um achado, mantido **pelo executor** em `previousFindings` e `localReviews`. Valores: `aberto`, `corrigido`, `rejeitado_com_evidencia`, `debito_aceito`, `divergencia`.
- **`decision`**: classificação **do auditor** na resposta. Valores: `novo`, `ja_conhecido`, `rejeitado_por_evidencia`, `divergencia`. A resposta não tem `status`.

| `decision` do auditor | Exige no pacote | Efeito no status (triagem do executor) | Fica em aberto no veredito? |
|---|---|---|---|
| `novo` | fingerprint **inédita** | entra como `aberto` | sim |
| `ja_conhecido` | fingerprint conhecida | nenhum | só se o status já era `aberto` ou `divergencia` |
| `rejeitado_por_evidencia` | fingerprint conhecida | o auditor concorda que a evidência refuta o achado ⇒ `rejeitado_com_evidencia` | não |
| `divergencia` | fingerprint conhecida; `newFact` obrigatório se o status era `corrigido`, `rejeitado_com_evidencia` ou `debito_aceito` | `divergencia` ⇒ investidor decide (protocolo §10) | sim |

- `rejeitado_por_evidencia` (decisão do auditor) **não** é sinônimo de `rejeitado_com_evidencia` (status). A decisão só confirma ou propõe a rejeição; quem grava o status é o executor.
- `divergencia` existe nos dois vocabulários com o mesmo sentido: há desacordo sem resolução objetiva.
- Achado conhecido e em aberto que o auditor **não cita** continua contando no veredito.

**Veredito esperado:**
- **BLOQUEADO:** há P0 ou P1 em aberto.
- **APROVADO_COM_RESSALVAS:** só há P2 ou P3 em aberto.
- **APROVADO:** nada em aberto.

`blockers` precisa ser exatamente o conjunto de P0/P1 em aberto.

## Contestação e fato novo
- `contestsDecision: "LD-NNN"` só aparece quando o achado **contesta** uma decisão protegida. Contra uma decisão `Aceito`, exige `newFact`. Para apenas citar uma regra, use `rule`.
- `newFact = { description, reference }`. A `reference` precisa ser identificável (commit, sha256 de log, medição com horário, documento com data) e não pode repetir a evidência anterior do mesmo achado.

## Fingerprint (protocolo §8.3)
`fingerprint` = 12 primeiros hex de `sha256("fp1|" + categoria + "|" + caminho + "|" + símbolo)`, em UTF-8.

- **Categoria e símbolo:** NFKD → remove marcas diacríticas → minúsculas → todo trecho não `[a-z0-9]` vira um espaço → apara as pontas. Texto vazio depois disso é erro.
- **Caminho:** NFC, `\` → `/`, sem `./` inicial nem barras repetidas, e mantém maiúsculas, porque o Git diferencia. Caminho absoluto, unidade do Windows, `.`/`..` e caractere de controle são erro.
- **A linha não entra.** O mesmo defeito em outra linha, ou noutro sistema operacional, tem a mesma fingerprint.
- O prefixo `fp1` versiona o algoritmo.
- Exemplo de referência, calculado com Python, independente do código: `{categoria: "Violação de ADR", caminho: "specs/adr/0010-mt5-realtime-via-broker.md", símbolo: "RealtimeCollector a cada 5 s"}` ⇒ `c4c5131b5633`.

## Hash do diff
- `diff.fullSha256` é o sha256 da saída de `git diff` com opções fixas (`--binary --full-index --no-renames -U3 --diff-algorithm=myers`, prefixos `a/` e `b/`, `core.quotePath=false`, arquivo de ordem vazio). O hash não depende da configuração Git de quem roda, e um teste prova isso.
- `diff.exportedSha256` é o hash do `diff.patch` exportado: só os arquivos exportados, na mesma ordem. Sem exclusões, é igual ao `fullSha256`.

## Sanitização (política v1, fail-closed)
**Por caminho (`classifyPath`):**
- **Recusa o pacote inteiro:** `.env*` (menos `.env.example`), dumps (`*.dump*`, `*.sql`, `*.db`, `*.sqlite`), chaves e certificados, `*.har`, `*.log`, `.npmrc`/`.pgpass`/`.netrc`, pastas `BBDC_BACKUPS`, `BBDC_REVIEWS` e `.venv`, e nome com caractere de controle.
- **Não exporta, mas lista o motivo:**
  - `CLAUDE.md`, `CLAUDE_MASTER*.md`, `docs/prompt-mestre-conselheiro.md`, `specs/handoffs/`, `specs/research/`, `specs/evidence/`, pastas `memory/`, artefatos de teste;
  - **todo arquivo binário** (byte NUL ou `-` no `--numstat`).
  - `--include <caminho>` exporta, de propósito, um arquivo da lista de exclusão. Ele ainda passa pela varredura e fica registrado em `sanitization.includedSensitive`.

**Por conteúdo (`scanText`):** varre o patch exportado, os caminhos, todos os textos da entrada e as decisões copiadas.
- **Bloqueio duro, sem exceção:**
  - chave privada;
  - tokens com formato conhecido: OpenAI, GitHub, AWS, Google, Slack;
  - JWT, `Bearer`, `Authorization: Basic …`, cookie de sessão do app;
  - termos da **lista local** `../BBDC_REVIEWS/.denylist`: nome, número de conta e afins, um por linha, nunca versionada. O pacote só registra quantos termos havia, e o achado nunca repete o termo.
- **Suspeito (`review`):**
  - URL com usuário e senha (`postgres://user:senha@…`);
  - variáveis `*PASSWORD/SECRET/TOKEN/KEY*=…`, em maiúsculas ou minúsculas e com ou sem `export`;
  - literal entre aspas atribuído a identificador que contenha `password/senha/secret/token/api_key/privateKey…` (inclui camelCase, como `vapidPrivateKey`);
  - hash de senha (`$argon2…$`, `$2b$…`);
  - cabeçalho `Cookie`;
  - e-mail fora dos domínios reservados (`example.*`, `.invalid`, `.test`);
  - CPF.
  - Bloqueia até o operador aceitar **o id exato** do achado (`--accept-hit <id>`), e o aceite fica em `sanitization.acceptedHits`.

**Lista local obrigatória (fail-closed):** sem `../BBDC_REVIEWS/.denylist` o pacote é recusado, a menos que se use `--no-denylist`. Nesse caso fica `sanitization.denylistWaived: true` e o CLI avisa.
- **Formato (`parseDenylist`):** UTF-8, com ou sem BOM; um termo por linha; linhas vazias e com `#` no início são ignoradas. UTF-16 (BOM ou byte NUL), UTF-8 inválido (ANSI) e termo sem letra latina nem dígito **recusam** o pacote, porque a lista ficaria sem efeito em silêncio. As mensagens citam só o número da linha.
- **Comparação:** mesma normalização da fingerprint (sem acentos, minúsculas, todo trecho fora de `[a-z0-9]` vira espaço), por palavras inteiras. Separadores de número são equivalentes entre si, mas `98765-4` não casa com `987654`: liste as duas formas.

**Varredura final:** os campos montados pelo próprio pacote (branch, decisões copiadas, comando) também passam pelas regras duras e pela lista local. A lista também é procurada no texto inteiro, o que pega um termo quebrado em linhas. A identidade fixa do repositório (`project`) não entra nessa varredura.

**Histórico local:** o `build-packet` lê os `packet.json` das subpastas **diretas** de `../BBDC_REVIEWS`, então pilotos aninhados não contam. Ele recusa o mesmo `fullSha256` já auditado e uma rodada menor ou igual à última do mesmo commit-base. É proteção de processo, não de segurança: apagar a pasta burla a checagem.

Não há heurística de "valor financeiro real". Esse controle é feito por exclusão dos documentos sensíveis e pela lista local. Valores que já estão nas specs versionadas podem sair, conforme a [política de relatórios](../reports/README.md).

## Uso
```bash
# 1. Pacote (sempre fora do repositório; padrão ../BBDC_REVIEWS/<AAAA-MM-DD>-<slug>/)
pnpm review:packet --input <entrada.json> --base <commit> --head HEAD --slug <nome> [--logs-dir <logs fora do repo>]
# 2. Conferir antes de enviar: sha256sum -c MANIFESTO.sha256 (dentro da pasta do pacote)
# 3. O investidor leva PROMPT.md + packet.json + diff.patch + audit.v1.schema.json ao ChatGPT e salva a resposta em JSON
# 4. Validar a resposta (só lê; exit 0 = válida, 1 = inválida/adulterada, 2 = uso)
pnpm review:check --packet <pasta do pacote> --response <resposta.json> [--repo .] [--json]
# Testes da própria ferramenta (repositórios Git sintéticos em %TEMP%; sem banco, XP ou MT5)
pnpm test:review
```
**Decisões técnicas:**
- **Testes em `node:test`, não em Vitest** (a spec 090 §2 cita Vitest). A ferramenta fica fora de `apps/` e `packages/`, e o `vitest.config.ts` só inclui esses diretórios. O `node:test` não exige dependência nem mudança na configuração do Vitest, e não altera as contagens já registradas de `pnpm test`.
- **A regra da 3ª rodada é conferida nas duas pontas, de propósito:** no `build-packet`, sobre a entrada, e no `check-report`, sobre o `packet.json`, que pode ter sido editado à mão depois de gerado.

Nenhum dos dois scripts acessa a rede: só módulos locais do Node e Git de leitura (`rev-parse`, `diff`, `cat-file`). Um teste estático confere isso.
