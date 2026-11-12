// Acesso ao Git SÓ DE LEITURA e só local: rev-parse, diff, cat-file. Nenhum subcomando de rede ou de escrita.
// Opções fixadas para que o diff (e o seu hash) não dependa da configuração de quem roda.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

// Arquivo de ordem vazio: neutraliza um diff.orderFile da configuração do usuário (o Git não aceita "-c diff.orderFile=").
const EMPTY_ORDERFILE = fileURLToPath(new URL("./empty.orderfile", import.meta.url));
const ORDER_OPTION = `-O${EMPTY_ORDERFILE}`;

const PINNED_CONFIG = [
  "core.quotePath=false",
  "diff.noprefix=false",
  "diff.mnemonicPrefix=false",
  "diff.relative=false",
  "diff.suppressBlankEmpty=false",
  "color.ui=false",
];

const DIFF_OPTIONS = [
  "--binary", "--full-index", "--no-color", "--no-ext-diff", "--no-textconv", "--no-renames",
  "-U3", "--inter-hunk-context=0", "--indent-heuristic", "--diff-algorithm=myers",
  "--src-prefix=a/", "--dst-prefix=b/",
];

/** Comando registrado em packet.diff.command (sem caminho local: o arquivo de ordem aparece como "<vazio>"). */
export const DIFF_COMMAND = ["git", ...PINNED_CONFIG.flatMap((c) => ["-c", c]), "diff", ...DIFF_OPTIONS, "-O<vazio>", "<base>", "<head>"].join(" ");

const READ_ONLY = new Set(["rev-parse", "diff", "cat-file"]);
// Variáveis herdadas que mudariam o repositório, a configuração ou poderiam disparar rede.
const DROPPED_ENV = ["GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_OBJECT_DIRECTORY", "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG_PARAMETERS", "GIT_CONFIG_COUNT", "GIT_NAMESPACE"];

function cleanEnv() {
  const env = { ...process.env, GIT_EXTERNAL_DIFF: "", GIT_PAGER: "cat", GIT_OPTIONAL_LOCKS: "0", GIT_NO_LAZY_FETCH: "1", GIT_TERMINAL_PROMPT: "0" };
  for (const key of Object.keys(env)) if (DROPPED_ENV.includes(key) || /^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(key)) delete env[key];
  return env;
}

export function gitBuffer(repo, args) {
  if (!READ_ONLY.has(args[0])) throw new Error(`subcomando Git não permitido: ${args[0]}`);
  return execFileSync("git", [...PINNED_CONFIG.flatMap((c) => ["-c", c]), ...args], {
    cwd: repo,
    encoding: "buffer",
    maxBuffer: 256 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"],
    env: cleanEnv(),
  });
}

export const gitText = (repo, args) => gitBuffer(repo, args).toString("utf8").trim();

export function resolveCommit(repo, ref) {
  try {
    return gitText(repo, ["rev-parse", "--verify", "--quiet", `${ref}^{commit}`]);
  } catch {
    return null;
  }
}

export function objectExists(repo, spec) {
  try {
    gitBuffer(repo, ["cat-file", "-e", spec]);
    return true;
  } catch {
    return false;
  }
}

/** Arquivos alterados entre dois commits, na ordem do Git: [{ status, path }]. Nomes crus (UTF-8), sem aspas. */
export function changedFiles(repo, base, head) {
  const parts = gitBuffer(repo, ["diff", "--no-renames", ORDER_OPTION, "--name-status", "-z", base, head, "--"]).toString("utf8").split("\0");
  const files = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    if (parts[i] === "") break;
    files.push({ status: parts[i].charAt(0), path: parts[i + 1] });
  }
  return files;
}

/** Caminhos que o Git trata como binários (numstat "-\t-"). */
export function binaryPaths(repo, base, head) {
  const binary = new Set();
  for (const part of gitBuffer(repo, ["diff", "--no-renames", ORDER_OPTION, "--numstat", "-z", base, head, "--"]).toString("utf8").split("\0")) {
    const m = part.match(/^(-|\d+)\t(-|\d+)\t(.+)$/s);
    if (m && m[1] === "-" && m[2] === "-") binary.add(m[3]);
  }
  return binary;
}

export function fullDiff(repo, base, head) {
  return gitBuffer(repo, ["diff", ...DIFF_OPTIONS, ORDER_OPTION, base, head, "--"]);
}

export function fileDiff(repo, base, head, path) {
  return gitBuffer(repo, ["diff", ...DIFF_OPTIONS, ORDER_OPTION, base, head, "--", `:(literal)${path}`]);
}

export function blob(repo, commit, path) {
  return gitBuffer(repo, ["cat-file", "blob", `${commit}:${path}`]);
}
