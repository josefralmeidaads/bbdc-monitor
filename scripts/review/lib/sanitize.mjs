// Política de sanitização v1 do pacote de auditoria externa (fail-closed).
// Caminho: block (recusa o pacote) · exclude (não exporta, lista o motivo) · export (exporta e varre o conteúdo).
// Conteúdo: "hard" bloqueia sempre; "review" bloqueia até o operador aceitar o id do achado (--accept-hit).
import { createHash } from "node:crypto";
import { CONTROL_CHARS, foldText } from "./text.mjs";

export const POLICY_VERSION = "1";

const BLOCK_BASENAME = [
  [/^\.env$/i, ".env com segredos"],
  [/^\.env\.(?!example$).+$/i, "variante de .env com segredos"],
  [/\.dump(\.|$)/i, "dump de banco"],
  [/\.(sql|sqlite|sqlite3|db)$/i, "banco ou dump SQL"],
  [/\.(pem|key|p12|pfx|keystore|jks)$/i, "chave ou certificado"],
  [/^id_(rsa|dsa|ecdsa|ed25519)/i, "chave SSH"],
  [/\.har$/i, "captura de tráfego (HAR)"],
  [/\.log$/i, "log bruto"],
  [/^\.(npmrc|pgpass|netrc)$/i, "arquivo de credencial"],
];
const BLOCK_SEGMENT = [
  [/^bbdc_backups$/i, "pasta de backups"],
  [/^bbdc_reviews$/i, "pasta de logs brutos de auditoria"],
  [/^\.venv$/i, "ambiente Python local"],
];
const EXCLUDE = [
  [/(^|\/)CLAUDE(_MASTER[^/]*)?\.md$/i, "documento de instruções com dados pessoais e financeiros"],
  [/^docs\/prompt-mestre-conselheiro\.md$/i, "Prompt Mestre do Conselheiro (complementar ao CLAUDE.md)"],
  [/^specs\/handoffs\//i, "handoff com dados pessoais e financeiros"],
  [/^specs\/research\//i, "pesquisa com dados da conta/telas da corretora"],
  [/^specs\/evidence\//i, "evidências (capturas)"],
  [/(^|\/)memory\//i, "memória de agente"],
  [/^(test-results|playwright-report)\//i, "artefato de teste"],
];

/** Classifica um caminho relativo do repositório. */
export function classifyPath(path) {
  if (CONTROL_CHARS.test(path)) return { action: "block", reason: "nome de arquivo com caractere de controle" };
  const p = path.normalize("NFC").replace(/\\/g, "/");
  const segments = p.split("/");
  if (segments.includes("..")) return { action: "block", reason: "caminho com .." };
  for (const seg of segments) for (const [re, reason] of BLOCK_SEGMENT) if (re.test(seg)) return { action: "block", reason };
  const base = segments.at(-1);
  for (const [re, reason] of BLOCK_BASENAME) if (re.test(base)) return { action: "block", reason };
  for (const [re, reason] of EXCLUDE) if (re.test(p)) return { action: "exclude", reason };
  return { action: "export", reason: null };
}

/** Heurística do Git: byte NUL = binário. */
export function isBinary(buffer) {
  return buffer.includes(0);
}

const SECRET_WORD = "(?:password|passwd|senha|secret|token|api[_-]?key|apikey|private[_-]?key|privatekey|access[_-]?key|client[_-]?secret)";
const HARD = [
  ["private-key", /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----/],
  ["openai-key", /\bsk-(?:proj-|live-|test-|svcacct-)?[A-Za-z0-9_-]{20,}/],
  ["github-token", /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/],
  ["aws-key", /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/],
  ["google-key", /\bAIza[0-9A-Za-z_-]{35}\b/],
  ["slack-token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["jwt", /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/],
  ["bearer-token", /\bBearer\s+[A-Za-z0-9._~+/-]{16,}=*/i],
  ["basic-auth", /\bAuthorization["']?\s*[:=]\s*["']?Basic\s+[A-Za-z0-9+/]{8,}={0,2}/i],
  ["session-cookie", /__Host-bbdc_session=[A-Za-z0-9._-]{8,}/],
];
const REVIEW = [
  ["url-credentials", /\b[a-z][a-z0-9+.-]*:\/\/[^\s/:@'"]+:[^\s/@'"]+@/i],
  ["env-secret", new RegExp(`^[\\s+-]*(?:export\\s+)?[A-Za-z0-9_]*${SECRET_WORD}[A-Za-z0-9_]*\\s*=\\s*\\S{4,}(?![^\\n]*[;(])`, "i")],
  ["secret-literal", new RegExp(`\\b\\w*${SECRET_WORD}\\w*["']?\\s*[:=]\\s*["'][^"'\\s]{8,}["']`, "i")],
  ["password-hash", /\$argon2(?:id|i|d)\$|\$2[aby]\$\d{2}\$/],
  ["cookie-header", /\b(?:set-cookie|cookie)\s*:\s*[^\s;=]+=[^\s;]{8,}/i],
  ["email", /[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}/],
  ["cpf", /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/],
];
const RESERVED_EMAIL = /@(?:[a-z0-9-]+\.)*(?:example\.(?:com|net|org)|example|invalid|test|localhost)$/i;

export function hitId(rule, source, lineText) {
  return createHash("sha256").update(`hit1|${rule}|${source}|${lineText}`, "utf8").digest("hex").slice(0, 12);
}

const padded = (text) => ` ${foldText(text)} `;

/**
 * Lê o arquivo da lista local (bytes) e devolve os termos. Fail-closed: codificação que não seja UTF-8 (com ou sem BOM)
 * ou termo que não sobra depois da normalização lançam erro — senão a lista ficaria sem efeito, em silêncio.
 * As mensagens citam só o número da linha, nunca o conteúdo.
 */
export function parseDenylist(buffer) {
  if ((buffer[0] === 0xff && buffer[1] === 0xfe) || (buffer[0] === 0xfe && buffer[1] === 0xff)) {
    throw new Error("lista local em UTF-16 (ex.: criada com '>' no PowerShell 5.1): salve-a em UTF-8");
  }
  if (buffer.includes(0)) throw new Error("lista local com byte NUL (provável UTF-16 sem BOM): salve-a em UTF-8");
  let text;
  try {
    // O TextDecoder já descarta o BOM UTF-8 inicial (ignoreBOM: false é o padrão).
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    throw new Error("lista local não é UTF-8 válido (ex.: ANSI/Windows-1252): salve-a em UTF-8");
  }
  const terms = [];
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) return;
    if (foldText(line) === "") throw new Error(`lista local, linha ${index + 1}: termo sem letra latina nem dígito (seria ignorado)`);
    terms.push(line);
  });
  return terms;
}

/** Prepara a lista local de termos (nome, nº de conta…): normalizada e sem vazios. Nunca é gravada no pacote. */
export function prepareDenylist(terms = []) {
  return terms.map((t) => padded(t)).filter((t) => t.trim().length > 0);
}

/**
 * Varre texto linha a linha (e o texto inteiro, para termos da lista local quebrados em linhas).
 * `terms` vem de prepareDenylist. Devolve achados { id, kind: "hard"|"review", rule, source, line, excerpt }.
 * O trecho mascara o valor encontrado; achados da lista local nunca mostram a linha nem o termo.
 */
export function scanText(text, { source, terms = [] } = {}) {
  const hits = [];
  const lines = text.split(/\r?\n/);
  lines.forEach((lineText, index) => {
    const line = index + 1;
    if (terms.length > 0 && terms.some((t) => padded(lineText).includes(t))) {
      hits.push({ id: hitId("denylist", source, lineText), kind: "hard", rule: "denylist", source, line, excerpt: "[linha omitida: termo da lista local]" });
    }
    for (const [rule, re] of HARD) {
      if (re.test(lineText)) hits.push({ id: hitId(rule, source, lineText), kind: "hard", rule, source, line, excerpt: mask(lineText, re, rule) });
    }
    for (const [rule, re] of REVIEW) {
      const match = lineText.match(re);
      if (!match) continue;
      if (rule === "email" && RESERVED_EMAIL.test(match[0])) continue;
      hits.push({ id: hitId(rule, source, lineText), kind: "review", rule, source, line, excerpt: mask(lineText, re, rule) });
    }
  });
  if (terms.length > 0 && !hits.some((h) => h.rule === "denylist")) {
    const whole = padded(text);
    if (terms.some((t) => whole.includes(t))) {
      hits.push({ id: hitId("denylist", source, foldText(text)), kind: "hard", rule: "denylist", source, line: 0, excerpt: "[termo da lista local quebrado entre linhas]" });
    }
  }
  return hits;
}

function mask(lineText, re, rule) {
  const flags = re.flags.includes("g") ? re.flags : `${re.flags}g`;
  const masked = lineText.replace(new RegExp(re.source, flags), `[REDIGIDO:${rule}]`);
  return masked.length > 160 ? `${masked.slice(0, 157)}...` : masked;
}
