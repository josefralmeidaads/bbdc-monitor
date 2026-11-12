// Regressões dos achados da revisão independente da ETAPA 3 (security-reviewer, Standards, Spec). Um teste por achado.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { checkResponse } from "../lib/check.mjs";
import { fingerprint } from "../lib/fingerprint.mjs";
import { buildPacket, loadHistory, writePacket } from "../lib/packet.mjs";
import { classifyPath, parseDenylist, prepareDenylist, scanText } from "../lib/sanitize.mjs";
import { validate } from "../lib/schema.mjs";
import { commitAll, synthetic, tempDir, tempRepo, writeFiles } from "./helpers.mjs";

const j = (...p) => p.join("");
const here = dirname(fileURLToPath(import.meta.url));
const NOW = new Date("2026-11-12T15:00:00.000Z");

function scenario(headFiles) {
  const repo = tempRepo();
  writeFiles(repo, { "apps/a.ts": "export const a = 1;\n" });
  const base = commitAll(repo, "base");
  writeFiles(repo, headFiles);
  return { repo, base, head: commitAll(repo, "head") };
}
const input = (o = {}) => ({ schemaVersion: "1", kind: "jfa.audit-input", objective: "Regressão.", round: 1, lockedDecisionIds: [], tests: { executed: [], notExecuted: [] }, localReviews: [], previousFindings: [], ...o });
const build = (s, o = {}) => buildPacket({ repo: s.repo, base: s.base, head: s.head, branch: "ticket/teste", input: input(), now: NOW, denylistWaived: true, ...o });

describe("SEC-P2-1 — formatos de segredo que escapavam da varredura", () => {
  const cases = {
    "URL com usuário e senha": j("DATABASE_URL: \"postgres://bbdc:", "Sup3rS3cr", "etPw@127.0.0.1:5434/bbdc\""),
    "Authorization Basic": j("Authorization: Ba", "sic dXNlcjpwYXNzd29yZA=="),
    "export de variável": j("export MT5_PASS", "WORD=abcdef12"),
    "variável em minúsculas": j("db_pass", "word=abcdef12"),
    "camelCase *PrivateKey": j("vapidPriv", "ateKey: \"BEl62iUYgUivxIkv69yViEuiBIa\""),
    "hash argon2": j("$argon", "2id$v=19$m=19456,t=2,p=1$c2FsdA$aGFzaA"),
  };
  for (const [name, text] of Object.entries(cases)) {
    it(`acusa: ${name}`, () => assert.ok(scanText(text, { source: "f.ts" }).length > 0, text));
  }
  it("continua sem acusar código comum", () => {
    assert.deepEqual(scanText("const token = await createToken();\nconst password = form.password;", { source: "f.ts" }), []);
  });
});

describe("SEC-P2-2 / Spec — lista local obrigatória (fail-closed)", () => {
  it("sem lista local e sem dispensa explícita, o pacote é recusado; a dispensa fica registrada", () => {
    const s = scenario({ "apps/a.ts": "export const a = 2;\n" });
    const r = build(s, { denylistWaived: false });
    assert.equal(r.ok, false);
    assert.match(r.errors.join("\n"), /lista local/);
    const waived = build(s);
    assert.equal(waived.ok, true, waived.errors.join("\n"));
    assert.equal(waived.packet.sanitization.denylistWaived, true);
    const withList = build(s, { denylistWaived: false, denylist: ["fulano sintetico"] });
    assert.equal(withList.ok, true);
    assert.equal(withList.packet.sanitization.denylistWaived, false);
  });
});

describe("SEC-P2-3 — validador ignora propriedades herdadas", () => {
  const schema = { type: "object", additionalProperties: false, required: ["a"], properties: { a: { type: "string" } } };
  it("recusa __proto__ e constructor como campos extras", () => {
    assert.equal(validate(schema, JSON.parse('{"a":"x","__proto__":"y"}')).length, 1);
    assert.equal(validate(schema, JSON.parse('{"a":"x","constructor":{"b":1}}')).length, 1);
  });
  it("obrigatório herdado não conta como presente", () => {
    assert.equal(validate({ type: "object", required: ["toString"] }, {}).length, 1);
  });
});

describe("SEC-P3-1 — varredura do pacote final e termo quebrado em linhas", () => {
  it("termo da lista local separado por quebra de linha é acusado", () => {
    assert.ok(scanText("Fulano\nSintetico", { source: "f.md", terms: prepareDenylist(["fulano sintetico"]) }).some((h) => h.rule === "denylist"));
  });
  it("campos montados pelo pacote (ex.: branch) também passam pela lista local", () => {
    const s = scenario({ "apps/a.ts": "export const a = 3;\n" });
    const r = build(s, { branch: "ticket/fulano-sintetico", denylistWaived: false, denylist: ["fulano sintetico"] });
    assert.equal(r.ok, false);
    assert.ok(!JSON.stringify(r).toLowerCase().includes("fulano"));
  });
});

describe("SEC-P3-2 — junction/symlink para dentro do repositório", () => {
  it("recusa saída cujo ancestral existente aponta para dentro do repositório", () => {
    const s = scenario({ "apps/a.ts": "export const a = 4;\n" });
    const outside = tempDir();
    const link = join(outside, "link");
    symlinkSync(s.repo, link, "junction");
    try {
      assert.throws(() => writePacket({ result: build(s), outDir: join(link, "novo", "pacote"), repo: s.repo }), /dentro do repositório/);
    } finally {
      unlinkSync(link);
    }
  });
});

describe("SEC-P3-3 — mensagens não repetem o valor recusado", () => {
  it("erro de enum não ecoa o valor", () => {
    const [e] = validate({ enum: ["a"] }, "valorSecreto123");
    assert.ok(!e.message.includes("valorSecreto123"));
  });
});

describe("Spec P2 — histórico local de rodadas e de diffs", () => {
  it("loadHistory lê só os pacotes das subpastas diretas", () => {
    const dir = tempDir();
    mkdirSync(join(dir, "2026-11-12-x"));
    writeFileSync(join(dir, "2026-11-12-x", "packet.json"), JSON.stringify({ kind: "jfa.audit-packet", baseCommit: "a".repeat(40), round: 1, diff: { fullSha256: "b".repeat(64) } }));
    mkdirSync(join(dir, "piloto", "aninhado"), { recursive: true });
    writeFileSync(join(dir, "piloto", "aninhado", "packet.json"), "{}");
    writeFileSync(join(dir, "solto.json"), "{}");
    const history = loadHistory(dir);
    assert.equal(history.length, 1);
    assert.equal(history[0].packet.round, 1);
  });

  it("recusa diff já auditado e rodada menor que a do histórico, mesmo com a entrada dizendo outra coisa", () => {
    const s = scenario({ "apps/a.ts": "export const a = 5;\n" });
    const first = build(s);
    const history = [{ dir: "x", packet: first.packet }];
    assert.match(build(s, { history }).errors.join("\n"), /mesmo diff/);
    writeFiles(s.repo, { "apps/a.ts": "export const a = 6;\n" });
    const head2 = commitAll(s.repo, "head2");
    const r = build({ ...s, head: head2 }, { history });
    assert.match(r.errors.join("\n"), /rodada/);
  });
});

describe("Spec P2 — mesma fingerprint em mais de uma fonte", () => {
  const fi = { category: "regressao", path: "apps/a.ts", symbol: "a" };
  const fp = fingerprint(fi);
  const local = { id: "R-1", fingerprint: fp, fingerprintInput: fi, severity: "P1", nature: "defeito_comprovado", file: "apps/a.ts", line: 1, evidence: "voltou", failureScenario: "x", recommendation: "y", status: "aberto" };
  const prev = { fingerprint: fp, fingerprintInput: fi, round: 1, severity: "P1", status: "corrigido", evidence: "teste verde" };

  it("build-packet recusa status conflitante entre revisão local e achados anteriores", () => {
    const s = scenario({ "apps/a.ts": "export const a = 7;\n" });
    const r = build(s, { input: input({ localReviews: [{ reviewer: "x", summary: "y", findings: [local] }], previousFindings: [prev] }) });
    assert.match(r.errors.join("\n"), /mais de uma fonte/);
  });

  it("check-report também recusa pacote com a mesma fingerprint em duas fontes", () => {
    const packet = { baseCommit: "a".repeat(40), headCommit: "b".repeat(40), round: 1, diff: { files: [{ path: "apps/a.ts", status: "M", exported: true }] }, lockedDecisions: [], localReviews: [{ reviewer: "x", summary: "y", findings: [local] }], previousFindings: [prev] };
    const response = { schemaVersion: "1", kind: "jfa.audit-response", packetSha256: "e".repeat(64), baseCommit: "a".repeat(40), headCommit: "b".repeat(40), round: 1, findings: [], verdict: "BLOQUEADO", blockers: [fp], optionalImprovements: [] };
    assert.match(checkResponse({ packet, packetSha256: "e".repeat(64), response }).errors.join("\n"), /mais de uma fonte/);
  });
});

describe("Spec P2 — documento pessoal fora do pacote", () => {
  it("Prompt Mestre do Conselheiro não é exportado", () => {
    assert.equal(classifyPath("docs/prompt-mestre-conselheiro.md").action, "exclude");
  });
});

describe("Standards — check-report robusto a manifesto sem packet.json", () => {
  it("sai com 1 e mensagem clara, sem stack trace", () => {
    const s = scenario({ "apps/a.ts": "export const a = 8;\n" });
    const out = join(tempDir(), "p");
    writePacket({ result: build(s), outDir: out, repo: s.repo });
    const manifest = readFileSync(join(out, "MANIFESTO.sha256"), "utf8").split("\n").filter((l) => !l.endsWith("packet.json")).join("\n");
    writeFileSync(join(out, "MANIFESTO.sha256"), manifest);
    unlinkSync(join(out, "packet.json"));
    const r = spawnSync(process.execPath, [join(here, "..", "check-report.mjs"), "--packet", out, "--response", join(out, "PROMPT.md")], { encoding: "utf8" });
    assert.equal(r.status, 1);
    assert.match(r.stdout, /packet\.json/);
    assert.doesNotMatch(r.stderr, /at .*\.mjs/);
  });
});

describe("helpers sintéticos continuam sem literal sensível", () => {
  it("o próprio arquivo de regressões não contém token reconhecível", () => {
    const own = readFileSync(fileURLToPath(import.meta.url), "utf8");
    assert.deepEqual(scanText(own, { source: "regressions.test.mjs" }).filter((h) => h.kind === "hard"), []);
    assert.ok(synthetic.githubToken().startsWith("gh"));
  });
});

describe("Missão 22 (P1) — o próprio código da ferramenta pode ser auditado", () => {
  it("linha de conteúdo citando o marcador de patch binário não é tratada como binário", () => {
    const s = scenario({ "tools/x.mjs": 'const marker = "GIT binary patch";\n' });
    const r = build(s);
    assert.equal(r.ok, true, r.errors.join("\n"));
  });
});

describe("Missão 22 (EXE-1) — lista local em codificação errada é recusada, não ignorada", () => {
  const term = "Zé Ninguém Sintético";
  const utf16 = (s) => Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(s, "utf16le")]);
  it("UTF-8, com ou sem BOM: lê os termos e ignora comentários e linhas vazias", () => {
    assert.deepEqual(parseDenylist(Buffer.from(`# comentário\n\n${term}\r\n98765-4\n`, "utf8")), [term, "98765-4"]);
    assert.deepEqual(parseDenylist(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(`${term}\n`, "utf8")])), [term]);
  });
  it("UTF-16 (com BOM, como o '>' do PowerShell 5.1) é recusado", () => {
    assert.throws(() => parseDenylist(utf16(`${term}\r\n`)), /UTF-16/);
    assert.throws(() => parseDenylist(Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from("x\n", "utf16le").swap16()])), /UTF-16/);
  });
  it("UTF-16 sem BOM (byte NUL) é recusado", () => {
    assert.throws(() => parseDenylist(Buffer.from(`${term}\n`, "utf16le")), /UTF-16|NUL/);
  });
  it("ANSI/cp1252 (UTF-8 inválido) é recusado", () => {
    assert.throws(() => parseDenylist(Buffer.from(`${term}\n`, "latin1")), /UTF-8/);
  });
  it("termo sem letra latina nem dígito é recusado com o número da linha, sem repetir o termo", () => {
    let message = "";
    try {
      parseDenylist(Buffer.from(`${term}\n*** ---\n`, "utf8"));
    } catch (e) {
      message = e.message;
    }
    assert.match(message, /linha 2/);
    assert.equal(message.includes("***"), false);
  });
  it("as mensagens de erro nunca repetem o conteúdo da lista", () => {
    for (const buf of [utf16(`${term}\n`), Buffer.from(`${term}\n`, "latin1")]) {
      try {
        parseDenylist(buf);
      } catch (e) {
        assert.equal(/Ningu|Sint/i.test(e.message), false, e.message);
      }
    }
  });
  it("CLI: lista em UTF-16 ⇒ exit 1 e nada gravado", () => {
    const s = scenario({ "apps/a.ts": `// ${term}\n` });
    const work = tempDir("jfa-review-enc-");
    const inputFile = join(work, "entrada.json");
    writeFileSync(inputFile, JSON.stringify(input()));
    const denylist = join(work, ".denylist");
    writeFileSync(denylist, utf16(`${term}\r\n`));
    const out = join(work, "pacote");
    const r = spawnSync(process.execPath, [join(here, "..", "build-packet.mjs"), "--repo", s.repo, "--input", inputFile, "--base", s.base, "--head", s.head, "--out", out, "--denylist", denylist], { encoding: "utf8" });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /UTF-16/);
    assert.equal(/Ningu|Sint/i.test(r.stderr), false);
    assert.equal(existsSync(out), false);
  });
});
