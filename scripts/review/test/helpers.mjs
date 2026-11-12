// Utilitários dos testes: segredos SINTÉTICOS montados em tempo de execução (nenhum literal sensível no código-fonte,
// para o próprio diff desta ferramenta passar no sanitizador) e repositórios Git temporários fora do projeto.
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const j = (...parts) => parts.join("");

export const synthetic = {
  openaiKey: () => j("s", "k-", "proj-", "A1b2C3d4E5f6G7h8I9j0K1l2M3n4"),
  githubToken: () => j("gh", "p_", "0123456789abcdefghijABCDEFGHIJ012345"),
  awsKey: () => j("AK", "IA", "ABCDEFGHIJKLMNOP"),
  jwt: () => j("ey", "JhbGciOiJIUzI1NiJ9", ".", "eyJzdWIiOiIxMjM0NTYifQ", ".", "c2lnbmF0dXJlLXNpbnRldGljYQ"),
  privateKey: () => j("-----BEGIN ", "RSA PRIVATE", " KEY-----\nMIIBOgIBAAJBAKj\n-----END ", "RSA PRIVATE", " KEY-----"),
  bearer: () => j("Author", "ization: Bearer ", "abcdefghijklmnopqrstuvwxyz012345"),
  sessionCookie: () => j("__Host-", "bbdc_session=", "abcdef0123456789abcdef"),
  envLine: () => j("POSTGRES_", "PASSWORD=", "senhaSintetica123"),
  passwordLiteral: () => j('const password = "', "naoEhSenhaReal9", '";'),
  email: () => j("fulano.sintetico", "@", "exemplo.com"),
  cpf: () => j("123.", "456.", "789-", "09"),
};

export function git(cwd, ...args) {
  return execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
}

/** Cria um repositório Git descartável em %TEMP% com usuário sintético e devolve o caminho. */
export function tempRepo() {
  const dir = mkdtempSync(join(tmpdir(), "jfa-review-repo-"));
  git(dir, "init", "-q", "-b", "main");
  git(dir, "config", "user.name", "Teste Sintetico");
  git(dir, "config", "user.email", "teste@example.invalid");
  git(dir, "config", "core.autocrlf", "false");
  git(dir, "config", "commit.gpgsign", "false");
  return dir;
}

export function writeFiles(dir, files) {
  for (const [rel, content] of Object.entries(files)) {
    const full = join(dir, rel);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
}

export function commitAll(dir, message) {
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "--allow-empty", "-m", message);
  return git(dir, "rev-parse", "HEAD");
}

export function tempDir(prefix = "jfa-review-out-") {
  return mkdtempSync(join(tmpdir(), prefix));
}
