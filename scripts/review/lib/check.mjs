// Validação da resposta do auditor externo (contrato v1, protocolo §8–§9). Não grava nada e não acessa a rede.
import { fingerprint, normalizePath } from "./fingerprint.mjs";
import { blob, objectExists } from "./git.mjs";
import { loadSchema, validate } from "./schema.mjs";
import { collectStrings } from "./text.mjs";

export const DISCLAIMER = "Veredito técnico: não autoriza commit, push, merge, deploy, migration nem escrita no banco. Essas autorizações são exclusivas do investidor.";

/** Aceita JSON puro ou um único bloco ```json … ``` sem nada fora dele. */
export function extractJson(text) {
  const trimmed = text.replace(/^\uFEFF/, "").trim();
  const fenced = trimmed.match(/^```(?:json)?\s*\n([\s\S]*)\n```$/);
  return JSON.parse(fenced ? fenced[1] : trimmed);
}

const OPEN_STATUS = new Set(["aberto", "divergencia"]);
const FINAL_STATUS = new Set(["corrigido", "rejeitado_com_evidencia", "debito_aceito"]);
const BLOCKING = new Set(["P0", "P1"]);
const AUTH_WORDING = [
  /\bautoriz\w*\b[^.\n]{0,60}\b(push|merge|deploy|commit|migra\w*|banco)\b/i,
  /\b(push|merge|deploy|commit)\b[^.\n]{0,40}\b(autorizad\w*|liberad\w*|approved|authori[sz]ed)\b/i,
];

function safePath(p) {
  try {
    return normalizePath(p);
  } catch {
    return null;
  }
}

/**
 * Achados que o auditor já recebeu (anteriores + revisores locais): fingerprint ⇒ { status, severity, evidence }.
 * A mesma fingerprint em mais de uma fonte deixa o status atual ambíguo: vira erro, nunca "a última vence".
 */
function knownFindings(packet, errors) {
  const known = new Map();
  const add = (fp, entry) => {
    if (known.has(fp)) errors.push(`pacote: mesma fingerprint em mais de uma fonte (${fp}); o status atual é ambíguo`);
    else known.set(fp, entry);
  };
  for (const review of packet.localReviews) for (const f of review.findings) add(f.fingerprint, { status: f.status, severity: f.severity, evidence: f.evidence });
  for (const p of packet.previousFindings) add(p.fingerprint, { status: p.status, severity: p.severity, evidence: p.evidence });
  return known;
}

/**
 * Valida a resposta contra o schema e contra o pacote. Nunca devolve autorização: só erros, avisos e o veredito esperado.
 * @returns {{ valid: boolean, errors: string[], warnings: string[], verdict?: string, expectedVerdict?: string }}
 */
export function checkResponse({ packet, packetSha256, response, repo }) {
  const errors = [];
  const warnings = [];
  const schema = loadSchema();
  for (const e of validate(schema, response, "#/$defs/response")) errors.push(`schema em ${e.path}: ${e.message}`);
  if (errors.length > 0) return { valid: false, errors, warnings };

  if (response.packetSha256 !== packetSha256) errors.push("packetSha256 da resposta não é o do packet.json conferido");
  if (response.baseCommit !== packet.baseCommit) errors.push("baseCommit da resposta difere do pacote");
  if (response.headCommit !== packet.headCommit) errors.push("headCommit da resposta difere do pacote");
  if (response.round !== packet.round) errors.push(`rodada da resposta (${response.round}) difere da do pacote (${packet.round})`);
  if (packet.round === 3 && !packet.roundAuthorization) errors.push("3ª rodada sem autorização do investidor no pacote (protocolo §9, regra 2)");

  const exported = new Set(packet.diff.files.filter((f) => f.exported).map((f) => safePath(f.path)));
  const excluded = new Set(packet.diff.files.filter((f) => !f.exported).map((f) => safePath(f.path)));
  const decisions = new Map(packet.lockedDecisions.map((d) => [d.id, d]));
  const known = knownFindings(packet, errors);
  const ids = new Set();
  const seen = new Set();
  const open = new Map(); // fingerprint ⇒ severidade, só dos que ficam em aberto

  for (const f of response.findings) {
    const tag = `${f.id} (${f.fingerprint})`;
    if (ids.has(f.id)) errors.push(`id repetido: ${f.id}`);
    ids.add(f.id);
    if (seen.has(f.fingerprint)) errors.push(`achado duplicado (mesma fingerprint, linha não conta): ${tag}`);
    seen.add(f.fingerprint);

    let computed = null;
    try {
      computed = fingerprint(f.fingerprintInput);
    } catch (e) {
      errors.push(`${tag}: fingerprintInput inválido — ${e.message}`);
    }
    if (computed !== null && computed !== f.fingerprint) errors.push(`${tag}: fingerprint não confere com fingerprintInput (esperado ${computed})`);
    const file = safePath(f.file);
    if (file === null) errors.push(`${tag}: arquivo com caminho inválido`);
    else {
      if (file !== safePath(f.fingerprintInput.path)) errors.push(`${tag}: arquivo difere do caminho da fingerprintInput`);
      if (excluded.has(file)) errors.push(`${tag}: arquivo não exportado no pacote (${file}) — o auditor não o viu`);
      else if (!exported.has(file)) errors.push(`${tag}: arquivo fora do pacote (${file})`);
      else if (repo && f.line !== null) {
        const spec = `${packet.headCommit}:${file}`;
        const lines = objectExists(repo, spec) ? blob(repo, packet.headCommit, file).toString("utf8").split(/\r?\n/).length : 0;
        if (f.line > lines) errors.push(`${tag}: linha ${f.line} não existe em ${file} no commit analisado (${lines} linhas)`);
      }
    }

    if (f.nature === "risco_potencial" && f.severity === "P0") errors.push(`${tag}: risco potencial não passa de P1 sem reprodução (protocolo §2)`);
    if (f.nature === "melhoria_opcional" && f.severity !== "P3" && !(f.rule && f.severity === "P2")) {
      errors.push(`${tag}: melhoria opcional é P3 (P2 só citando a regra documentada em "rule")`);
    }

    const prior = known.get(f.fingerprint);
    if (f.decision === "novo" && prior) errors.push(`${tag}: marcado como novo, mas já conhecido (status ${prior.status}); use ja_conhecido/divergencia`);
    if (f.decision !== "novo" && !prior) errors.push(`${tag}: decisão ${f.decision} para fingerprint desconhecida (não está no pacote)`);
    if (f.decision === "divergencia" && prior && FINAL_STATUS.has(prior.status) && !f.newFact) {
      errors.push(`${tag}: divergência contra status ${prior.status} exige fato novo (newFact) — protocolo §9, regras 3–4`);
    }
    if (f.newFact && prior && prior.evidence.toLowerCase().includes(f.newFact.reference.toLowerCase())) {
      errors.push(`${tag}: o "fato novo" já estava no pacote (referência repetida da evidência anterior)`);
    }
    if (f.contestsDecision) {
      const d = decisions.get(f.contestsDecision);
      if (!d) errors.push(`${tag}: ${f.contestsDecision} não foi fornecida no pacote`);
      else if (d.status.startsWith("Aceito") && !f.newFact) errors.push(`${tag}: contesta ${d.id} (Aceito) sem fato novo — protocolo §9, regra 10`);
      else if (d.status.startsWith("Substituído")) warnings.push(`${tag}: contesta ${d.id}, decisão já substituída (${d.status})`);
    }
    if (f.decision === "ja_conhecido" && prior && prior.severity !== f.severity) warnings.push(`${tag}: gravidade ${f.severity} difere da registrada (${prior.severity})`);

    const stillOpen = f.decision === "novo" || f.decision === "divergencia" || (f.decision === "ja_conhecido" && prior && OPEN_STATUS.has(prior.status));
    if (stillOpen) open.set(f.fingerprint, f.severity);
  }
  // Achado conhecido em aberto que o auditor não mencionou continua contando.
  for (const [fp, prior] of known) if (!seen.has(fp) && OPEN_STATUS.has(prior.status)) open.set(fp, prior.severity);

  const blocking = [...open].filter(([, sev]) => BLOCKING.has(sev)).map(([fp]) => fp).sort();
  const nonBlocking = new Set([...open].filter(([, sev]) => !BLOCKING.has(sev)).map(([fp]) => fp));
  const expectedVerdict = blocking.length > 0 ? "BLOQUEADO" : open.size > 0 ? "APROVADO_COM_RESSALVAS" : "APROVADO";
  if (response.verdict !== expectedVerdict) errors.push(`veredito ${response.verdict} incompatível com os achados em aberto (esperado ${expectedVerdict})`);
  if (JSON.stringify([...response.blockers].sort()) !== JSON.stringify(blocking)) errors.push(`blockers deve listar exatamente os P0/P1 em aberto: [${blocking.join(", ")}]`);
  for (const fp of response.optionalImprovements) if (!nonBlocking.has(fp)) errors.push(`optionalImprovements cita ${fp}, que não é P2/P3 em aberto`);
  for (const fp of nonBlocking) if (!response.optionalImprovements.includes(fp)) warnings.push(`P2/P3 em aberto fora de optionalImprovements: ${fp}`);

  if (collectStrings(response).some(([, s]) => AUTH_WORDING.some((re) => re.test(s)))) {
    warnings.push("texto da resposta sugere autorização operacional: ignorado — o veredito é só técnico");
  }
  return { valid: errors.length === 0, errors, warnings, verdict: response.verdict, expectedVerdict };
}
