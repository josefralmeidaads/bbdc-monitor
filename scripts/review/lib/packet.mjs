// Montagem do pacote de auditoria externa (contrato v1). Fail-closed: qualquer dúvida ⇒ { ok: false, errors }.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fingerprint } from "./fingerprint.mjs";
import { DIFF_COMMAND, binaryPaths, blob, changedFiles, fileDiff, fullDiff, objectExists, resolveCommit } from "./git.mjs";
import { sha256, writeManifest } from "./manifest.mjs";
import { POLICY_VERSION, classifyPath, isBinary, prepareDenylist, scanText } from "./sanitize.mjs";
import { SCHEMA_PATH, loadSchema, validate } from "./schema.mjs";
import { collectStrings } from "./text.mjs";

export const PROJECT = "josefralmeidaads/bbdc-monitor";
export const DECISIONS_PATH = "specs/review/locked-decisions.md";
export const MAX_EXPORT_BYTES = 1_500_000;
const SUPPORTED_STATUS = new Set(["A", "M", "D", "T"]);

export const INSTRUCTIONS = [
  "Você é o auditor externo independente do projeto JFA (protocolo docs/agents/review-protocol.md).",
  "Responda SOMENTE com um objeto JSON válido conforme $defs/response do schema anexo.",
  "Não reabra decisões protegidas nem achados rejeitado_com_evidencia sem fato novo identificável (newFact).",
  "Não peça reexecução de teste cujo escopo não mudou desde o log.",
  "Separe bloqueios (P0/P1) de melhorias opcionais. Sem evidência não há achado.",
  "O veredito é técnico: não inclua autorização de commit, push, merge, deploy, migration ou escrita no banco.",
].join(" ");

/** Lê o registro de decisões protegidas: "### LD-NNN — título" + "**Status:**" e linhas de tabela "| LD-NNN | título | fonte | status |". */
export function parseLockedDecisions(markdown) {
  const map = new Map();
  const plain = (s) => s?.replace(/\*\*/g, "").trim();
  const lines = markdown.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const heading = lines[i].match(/^### (LD-\d{3}) — (.+?)\s*$/);
    if (heading) {
      const block = [];
      for (let k = i + 1; k < lines.length && !/^#{1,3} /.test(lines[k]); k += 1) block.push(lines[k]);
      const text = block.join("\n");
      const status = plain(text.match(/\*\*Status:\*\*\s*([^·\n]+)/)?.[1]);
      const reopen = plain(text.match(/\*\*Reabrir só se:\*\*\s*(.+)/)?.[1]);
      map.set(heading[1], { id: heading[1], title: plain(heading[2]), status: status ?? "não informado", ...(reopen ? { reopenOnlyIf: reopen } : {}) });
      continue;
    }
    const row = lines[i].match(/^\| (LD-\d{3}) \| ([^|]+?) \| [^|]+? \| ([^|]+?) \|\s*$/);
    if (row) map.set(row[1], { id: row[1], title: row[2].trim(), status: row[3].trim() });
  }
  return map;
}

function isInside(parent, child) {
  const rel = relative(parent, child);
  return rel === "" || (!rel.startsWith("..") && !isAbsolute(rel));
}

/** Caminho real do ancestral existente mais próximo + o resto: pega junction/symlink mesmo se a pasta final ainda não existe. */
export function realOrResolved(path) {
  let current = resolve(path);
  const rest = [];
  for (;;) {
    try {
      return join(realpathSync(current), ...rest);
    } catch {
      const parent = dirname(current);
      if (parent === current) return resolve(path);
      rest.unshift(basename(current));
      current = parent;
    }
  }
}

/**
 * Pacotes já gerados: só `packet.json` das subpastas DIRETAS de `dir` (pacotes de piloto aninhados não contam).
 * Arquivo ilegível vira { dir, error } — buildPacket recusa (fail-closed).
 */
export function loadHistory(dir) {
  if (!dir || !existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = join(dir, entry.name, "packet.json");
    if (!existsSync(file)) continue;
    try {
      out.push({ dir: entry.name, packet: JSON.parse(readFileSync(file, "utf8")) });
    } catch {
      out.push({ dir: entry.name, error: "packet.json ilegível" });
    }
  }
  return out;
}

/**
 * Monta o pacote. Não grava nada e não acessa a rede.
 * @returns {{ ok: boolean, errors: string[], hits: object[], packet?: object, patch?: Buffer }}
 */
export function buildPacket({
  repo, base, head, branch, input, decisionsText, logsDir, denylist = [], denylistWaived = false, history = [],
  acceptHits = [], include = [], now = new Date(), maxExportBytes = MAX_EXPORT_BYTES,
}) {
  const errors = [];
  const hits = [];
  const fail = () => ({ ok: false, errors, hits });
  const schema = loadSchema();

  for (const e of validate(schema, input, "#/$defs/input")) errors.push(`entrada fora do schema em ${e.path}: ${e.message}`);
  if (errors.length > 0) return fail();

  const terms = prepareDenylist(denylist);
  if (terms.length === 0 && !denylistWaived) {
    errors.push("lista local de termos ausente (../BBDC_REVIEWS/.denylist com nome, nº de conta…): crie-a ou dispense explicitamente com --no-denylist, que fica registrado no pacote");
    return fail();
  }

  const baseCommit = resolveCommit(repo, base);
  const headCommit = resolveCommit(repo, head);
  if (!baseCommit) errors.push(`commit-base não encontrado: ${base}`);
  if (!headCommit) errors.push(`commit analisado não encontrado: ${head}`);
  if (errors.length > 0) return fail();
  if (baseCommit === headCommit) {
    errors.push("pacote vazio: commit-base e commit analisado são o mesmo");
    return fail();
  }

  if (input.round >= 2 && !input.previousRound) errors.push("rodada ≥ 2 exige previousRound (pacote e diff da rodada anterior)");
  if (input.round === 3 && !input.roundAuthorization) errors.push("3ª rodada só com roundAuthorization do investidor (protocolo §9, regra 2)");

  const files = changedFiles(repo, baseCommit, headCommit);
  if (files.length === 0) {
    errors.push("pacote vazio: nenhum arquivo alterado entre os commits");
    return fail();
  }
  const fullSha256 = sha256(fullDiff(repo, baseCommit, headCommit));
  if (input.previousRound?.diffSha256 === fullSha256) errors.push("mesmo diff já auditado na rodada anterior (protocolo §9, regra 5): use o relatório anterior");

  // Histórico local (não depende só do que a entrada declara).
  let lastRound = 0;
  for (const h of history) {
    if (h.error) {
      errors.push(`histórico de pacotes ilegível em ${h.dir}: confira antes de gerar outro`);
      continue;
    }
    if (h.packet?.baseCommit !== baseCommit) continue;
    if (h.packet.diff?.fullSha256 === fullSha256) errors.push(`mesmo diff já auditado (pacote anterior em ${h.dir}; protocolo §9, regra 5)`);
    lastRound = Math.max(lastRound, Number(h.packet.round) || 0);
  }
  if (lastRound > 0 && input.round <= lastRound) errors.push(`rodada declarada ${input.round}, mas o histórico local já tem a rodada ${lastRound} para este commit-base`);

  const includeSet = new Set(include);
  const binaries = binaryPaths(repo, baseCommit, headCommit);
  const diffFiles = [];
  const chunks = [];
  const includedSensitive = [];
  for (const { status, path } of files) {
    if (!SUPPORTED_STATUS.has(status)) {
      errors.push(`status de arquivo não suportado (${status}): ${path}`);
      continue;
    }
    const policy = classifyPath(path);
    if (policy.action === "block") {
      errors.push(`bloqueado: ${path} — ${policy.reason}`);
      continue;
    }
    const binary = binaries.has(path)
      || (status !== "D" && isBinary(blob(repo, headCommit, path)))
      || (status !== "A" && isBinary(blob(repo, baseCommit, path)));
    if (binary) {
      diffFiles.push({ path, status, exported: false, reason: "binário (não exportado)" });
      continue;
    }
    if (policy.action === "exclude" && !includeSet.has(path)) {
      diffFiles.push({ path, status, exported: false, reason: policy.reason });
      continue;
    }
    if (policy.action === "exclude") includedSensitive.push(path);
    const chunk = fileDiff(repo, baseCommit, headCommit, path);
    hits.push(...scanText(chunk.toString("utf8"), { source: path, terms }));
    chunks.push(chunk);
    diffFiles.push({ path, status, exported: true });
  }
  for (const path of include) if (!files.some((f) => f.path === path)) errors.push(`--include de arquivo fora do diff: ${path}`);
  hits.push(...scanText(files.map((f) => f.path).join("\n"), { source: "caminhos", terms }));
  for (const [where, text] of collectStrings(input, "entrada")) hits.push(...scanText(text, { source: where, terms }));

  const patch = Buffer.concat(chunks);
  if (patch.length === 0 && errors.length === 0) errors.push("nada exportável: todos os arquivos do diff foram excluídos pela política");
  // O marcador só conta como linha inteira (como o Git o emite); linhas de conteúdo do patch começam com "+", "-" ou espaço.
  if (patch.includes(0) || /^GIT binary patch$/m.test(patch.toString("latin1"))) errors.push("conteúdo binário no patch exportado");
  if (patch.length > maxExportBytes) errors.push(`patch exportado grande demais (${patch.length} bytes > ${maxExportBytes})`);

  // Decisões protegidas: as pedidas + as citadas em "rule" dos revisores locais.
  const wanted = new Set(input.lockedDecisionIds);
  for (const review of input.localReviews) for (const f of review.findings) for (const id of (f.rule ?? "").match(/LD-\d{3}/g) ?? []) wanted.add(id);
  const lockedDecisions = [];
  if (wanted.size > 0) {
    const text = decisionsText ?? (objectExists(repo, `${headCommit}:${DECISIONS_PATH}`) ? blob(repo, headCommit, DECISIONS_PATH).toString("utf8") : null);
    if (text === null) errors.push(`registro de decisões ausente no commit analisado (${DECISIONS_PATH})`);
    else {
      const map = parseLockedDecisions(text);
      for (const id of [...wanted].sort()) {
        if (map.has(id)) lockedDecisions.push(map.get(id));
        else errors.push(`decisão protegida inexistente no registro: ${id}`);
      }
    }
  }

  // Testes: só com log conferido por hash; logs brutos ficam fora do repositório e fora do pacote.
  const executed = [];
  if (input.tests.executed.length > 0) {
    if (!logsDir) errors.push("testes executados exigem --logs-dir para conferir o hash de cada log");
    else if (isInside(realOrResolved(repo), realOrResolved(logsDir))) errors.push("--logs-dir dentro do repositório: logs brutos ficam fora do Git");
    else {
      for (const t of input.tests.executed) {
        const file = join(logsDir, t.logFile);
        if (!existsSync(file)) errors.push(`log não encontrado: ${t.logFile}`);
        else if (sha256(readFileSync(file)) !== t.logSha256) errors.push(`hash do log não confere: ${t.logFile} (${t.command})`);
        if (!resolveCommit(repo, t.commit)) errors.push(`commit do teste não existe no repositório: ${t.commit}`);
        executed.push({ ...t, verified: true });
      }
    }
  }

  // Achados: fingerprint recalculada; cada fingerprint numa fonte só (senão o status atual é ambíguo).
  const previous = new Set();
  for (const p of input.previousFindings) {
    if (fingerprint(p.fingerprintInput) !== p.fingerprint) errors.push(`fingerprint não confere com fingerprintInput (achado anterior ${p.fingerprint})`);
    if (previous.has(p.fingerprint)) errors.push(`achado anterior duplicado: ${p.fingerprint}`);
    previous.add(p.fingerprint);
  }
  const local = new Set();
  for (const review of input.localReviews) for (const f of review.findings) {
    if (fingerprint(f.fingerprintInput) !== f.fingerprint) errors.push(`fingerprint não confere com fingerprintInput (${review.reviewer} ${f.id})`);
    if (previous.has(f.fingerprint) || local.has(f.fingerprint)) errors.push(`mesma fingerprint em mais de uma fonte (${f.fingerprint}): consolide o status atual em previousFindings`);
    local.add(f.fingerprint);
  }

  // Conteúdo: duro bloqueia sempre; suspeito só passa com aceite exato do operador.
  const accept = new Set(acceptHits);
  const accepted = [];
  for (const h of hits) {
    if (h.kind === "hard") errors.push(`conteúdo proibido (${h.rule}) em ${h.source}:${h.line} [${h.id}]`);
    else if (!accept.has(h.id)) errors.push(`conteúdo suspeito (${h.rule}) em ${h.source}:${h.line} [${h.id}] — revise e, se for seguro, aceite com --accept-hit ${h.id}`);
    else if (!accepted.includes(h.id)) accepted.push(h.id);
  }
  for (const id of accept) if (!hits.some((h) => h.id === id && h.kind === "review")) errors.push(`--accept-hit sem achado revisável correspondente: ${id}`);

  if (errors.length > 0) return fail();

  const packet = {
    schemaVersion: "1",
    kind: "jfa.audit-packet",
    project: PROJECT,
    branch,
    baseCommit,
    headCommit,
    round: input.round,
    ...(input.roundAuthorization ? { roundAuthorization: input.roundAuthorization } : {}),
    ...(input.previousRound ? { previousRound: input.previousRound } : {}),
    objective: input.objective,
    ...(input.ticket ? { ticket: input.ticket } : {}),
    generatedAt: now.toISOString(),
    diff: { command: DIFF_COMMAND, fullSha256, exportedSha256: sha256(patch), exportedBytes: patch.length, files: diffFiles },
    lockedDecisions,
    tests: { executed, notExecuted: input.tests.notExecuted },
    localReviews: input.localReviews,
    previousFindings: input.previousFindings,
    sanitization: { policyVersion: POLICY_VERSION, denylistTerms: terms.length, denylistWaived: terms.length === 0, acceptedHits: accepted, includedSensitive },
    instructions: INSTRUCTIONS,
  };

  // Varredura final do que vai sair (campos montados aqui, como branch e decisões copiadas). `project` é a identidade fixa do repositório.
  const exportedFields = { ...packet };
  delete exportedFields.project;
  for (const [where, text] of collectStrings(exportedFields, "pacote")) {
    for (const h of scanText(text, { source: where, terms })) if (h.kind === "hard") errors.push(`conteúdo proibido (${h.rule}) em ${where} [${h.id}]`);
  }
  for (const e of validate(schema, packet, "#/$defs/packet")) errors.push(`pacote gerado fora do schema em ${e.path}: ${e.message}`);
  if (errors.length > 0) return fail();
  return { ok: true, errors: [], hits, packet, patch };
}

export function renderPrompt(packet, packetSha256) {
  const exported = packet.diff.files.filter((f) => f.exported).length;
  return [
    `# Auditoria externa JFA — rodada ${packet.round}`,
    "",
    "Anexos (confira pelo MANIFESTO.sha256): `packet.json`, `diff.patch`, `audit.v1.schema.json`.",
    "",
    `- Commit-base: \`${packet.baseCommit}\``,
    `- Commit analisado: \`${packet.headCommit}\``,
    `- sha256 do diff completo: \`${packet.diff.fullSha256}\` · do patch exportado: \`${packet.diff.exportedSha256}\``,
    `- Arquivos: ${packet.diff.files.length} no diff, ${exported} exportados (os demais estão listados em packet.json com o motivo).`,
    `- **packetSha256** (copie na resposta): \`${packetSha256}\``,
    "",
    "## Regras",
    packet.instructions,
    "",
    "## Formato da resposta",
    "Um único objeto JSON, sem texto fora dele, conforme `$defs/response` do schema anexo:",
    "- `packetSha256`, `baseCommit`, `headCommit` e `round` iguais aos acima.",
    "- Achado já listado em `previousFindings` ou em `localReviews`: copie a mesma `fingerprint` e `fingerprintInput`.",
    "- Achado novo: calcule a `fingerprint` com o trecho abaixo (execute-o; não estime o hash). A linha do arquivo não entra.",
    "- `decision`: `novo` (fingerprint inédita) · `ja_conhecido` · `rejeitado_por_evidencia` (concorda que a evidência refuta o achado) · `divergencia` (contesta o status atual; contra status final exige `newFact`).",
    "- `contestsDecision` (LD-NNN) só quando contestar uma decisão protegida, sempre com `newFact`. Para citar uma regra, use `rule`.",
    "- `verdict`: BLOQUEADO se houver P0/P1 em aberto; APROVADO_COM_RESSALVAS se só P2/P3 em aberto; APROVADO se nada em aberto. `blockers` = fingerprints dos P0/P1 em aberto.",
    "- Não existe campo de autorização: o veredito é técnico e não autoriza commit, push, merge, deploy, migration nem escrita no banco.",
    "",
    "```python",
    "import hashlib, re, unicodedata",
    "def fold(s):",
    "    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.category(c).startswith('M'))",
    "    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()",
    "def fingerprint(category, path, symbol):",
    "    p = re.sub(r'/{2,}', '/', unicodedata.normalize('NFC', path).replace('\\\\', '/'))",
    "    while p.startswith('./'): p = p[2:]",
    "    key = 'fp1|' + fold(category) + '|' + p.rstrip('/') + '|' + fold(symbol)",
    "    return hashlib.sha256(key.encode('utf-8')).hexdigest()[:12]",
    "```",
    "",
  ].join("\n");
}

/** Grava o pacote FORA do repositório, numa pasta nova, com MANIFESTO.sha256. Lança erro se algo não for seguro. */
export function writePacket({ result, outDir, repo }) {
  if (!result?.ok) throw new Error("pacote recusado: nada foi gravado");
  const out = resolve(outDir);
  if (isInside(realOrResolved(repo), realOrResolved(out))) throw new Error(`pasta de saída dentro do repositório (${out}): pacotes ficam fora do Git`);
  if (existsSync(out) && readdirSync(out).length > 0) throw new Error(`pasta de saída não está vazia: ${out}`);
  mkdirSync(out, { recursive: true });
  const packetJson = `${JSON.stringify(result.packet, null, 2)}\n`;
  writeFileSync(join(out, "packet.json"), packetJson);
  writeFileSync(join(out, "diff.patch"), result.patch);
  copyFileSync(SCHEMA_PATH, join(out, "audit.v1.schema.json"));
  const packetSha256 = sha256(packetJson);
  writeFileSync(join(out, "PROMPT.md"), renderPrompt(result.packet, packetSha256));
  writeManifest(out, ["packet.json", "diff.patch", "audit.v1.schema.json", "PROMPT.md"]);
  return { outDir: out, packetSha256 };
}
