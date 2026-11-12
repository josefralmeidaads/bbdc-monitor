import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { DISCLAIMER } from "../lib/check.mjs";
import { fingerprint } from "../lib/fingerprint.mjs";
import { gitBuffer } from "../lib/git.mjs";
import { commitAll, tempDir, tempRepo, writeFiles } from "./helpers.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const BUILD = join(root, "build-packet.mjs");
const CHECK = join(root, "check-report.mjs");
const node = (script, args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });

function setup(headFiles = { "apps/a.ts": "export const a = 2;\n" }) {
  const repo = tempRepo();
  writeFiles(repo, { "apps/a.ts": "export const a = 1;\n" });
  const base = commitAll(repo, "base");
  writeFiles(repo, headFiles);
  const head = commitAll(repo, "head");
  const work = tempDir("jfa-review-work-");
  const inputFile = join(work, "entrada.json");
  writeFileSync(inputFile, JSON.stringify({
    schemaVersion: "1", kind: "jfa.audit-input", objective: "Piloto sintético.", round: 1, lockedDecisionIds: [],
    tests: { executed: [], notExecuted: [{ command: "pnpm test", reason: "piloto sintético", risk: "nenhum" }] }, localReviews: [], previousFindings: [],
  }));
  return { repo, base, head, work, inputFile, out: join(work, "pacote") };
}

function responseFor(out, overrides = {}) {
  const packet = JSON.parse(readFileSync(join(out, "packet.json"), "utf8"));
  const manifest = readFileSync(join(out, "MANIFESTO.sha256"), "utf8");
  const packetSha256 = manifest.match(/^([0-9a-f]{64}) {2}packet\.json$/m)[1];
  const fi = { category: "texto", path: "apps/a.ts", symbol: "constante a" };
  return {
    schemaVersion: "1", kind: "jfa.audit-response", packetSha256, baseCommit: packet.baseCommit, headCommit: packet.headCommit, round: 1,
    findings: [{ id: "GPT-1", fingerprint: fingerprint(fi), fingerprintInput: fi, severity: "P3", nature: "melhoria_opcional", file: "apps/a.ts", line: 1, evidence: "linha 1 do diff", failureScenario: "nenhum impacto", recommendation: "comentar", decision: "novo" }],
    verdict: "APROVADO_COM_RESSALVAS", blockers: [], optionalImprovements: [fingerprint(fi)],
    ...overrides,
  };
}

describe("CLIs", () => {
  it("uso incorreto devolve 2", () => {
    assert.equal(node(BUILD, []).status, 2);
    assert.equal(node(CHECK, []).status, 2);
    assert.equal(node(BUILD, ["--nao-existe"]).status, 2);
  });

  it("fluxo completo: monta o pacote, valida resposta boa (0) e ruim (1), sem gravar nada na validação", () => {
    const s = setup();
    const built = node(BUILD, ["--repo", s.repo, "--base", s.base, "--head", s.head, "--input", s.inputFile, "--out", s.out, "--no-denylist"]);
    assert.equal(built.status, 0, built.stderr);
    assert.match(built.stdout, /Nada foi enviado/);

    const good = join(s.work, "boa.json");
    writeFileSync(good, `\`\`\`json\n${JSON.stringify(responseFor(s.out), null, 2)}\n\`\`\``);
    const before = [readdirSync(s.out).join(","), readdirSync(s.work).join(",")];
    const ok = node(CHECK, ["--packet", s.out, "--response", good, "--repo", s.repo]);
    assert.equal(ok.status, 0, ok.stdout);
    assert.ok(ok.stdout.includes(DISCLAIMER));
    assert.deepEqual([readdirSync(s.out).join(","), readdirSync(s.work).join(",")], before, "a validação não grava nada");

    const bad = join(s.work, "ruim.json");
    writeFileSync(bad, JSON.stringify(responseFor(s.out, { verdict: "APROVADO" })));
    const ko = node(CHECK, ["--packet", s.out, "--response", bad, "--json"]);
    assert.equal(ko.status, 1);
    const parsed = JSON.parse(ko.stdout);
    assert.equal(parsed.valid, false);
    assert.equal(parsed.disclaimer, DISCLAIMER);

    const lineOut = join(s.work, "linha.json");
    const r = responseFor(s.out);
    r.findings[0].line = 50;
    writeFileSync(lineOut, JSON.stringify(r));
    assert.equal(node(CHECK, ["--packet", s.out, "--response", lineOut, "--repo", s.repo]).status, 1, "linha inexistente no commit analisado");

    writeFileSync(join(s.out, "diff.patch"), "adulterado\n");
    const tampered = node(CHECK, ["--packet", s.out, "--response", good]);
    assert.equal(tampered.status, 1);
    assert.match(tampered.stdout, /hash não confere: diff\.patch/);
  });

  it("texto fora do JSON na resposta é recusado", () => {
    const s = setup();
    assert.equal(node(BUILD, ["--repo", s.repo, "--base", s.base, "--head", s.head, "--input", s.inputFile, "--out", s.out, "--no-denylist"]).status, 0);
    const file = join(s.work, "prosa.json");
    writeFileSync(file, `Segue minha análise:\n${JSON.stringify(responseFor(s.out))}`);
    assert.equal(node(CHECK, ["--packet", s.out, "--response", file]).status, 1);
  });

  it("sem lista local e sem --no-denylist o pacote é recusado (fail-closed)", () => {
    const s = setup();
    const r = node(BUILD, ["--repo", s.repo, "--base", s.base, "--head", s.head, "--input", s.inputFile, "--out", s.out]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /lista local/);
    assert.equal(existsSync(s.out), false);
  });

  it("pacote com arquivo proibido sai com 1 e não cria a pasta", () => {
    const s = setup({ ".env": "SEGREDO=1\n" });
    const r = node(BUILD, ["--repo", s.repo, "--base", s.base, "--head", s.head, "--input", s.inputFile, "--out", s.out, "--no-denylist"]);
    assert.equal(r.status, 1);
    assert.match(r.stderr, /PACOTE RECUSADO/);
    assert.equal(existsSync(s.out), false);
  });
});

describe("sem comunicação externa", () => {
  const sources = [BUILD, CHECK, ...readdirSync(join(root, "lib")).filter((f) => f.endsWith(".mjs")).map((f) => join(root, "lib", f))];
  const forbidden = [
    /from\s+["']node:(http|https|http2|net|tls|dgram|dns)["']/,
    /from\s+["'](undici|axios|node-fetch|openai|ws)["']/,
    /\bfetch\s*\(/,
    /\bWebSocket\b/,
    /XMLHttpRequest/,
    /https?:\/\/(?!json-schema\.org|github\.com\/josefralmeidaads)/,
  ];
  for (const file of sources) {
    it(`sem rede em ${file.slice(root.length + 1)}`, () => {
      const text = readFileSync(file, "utf8");
      for (const re of forbidden) assert.doesNotMatch(text, re);
    });
  }

  it("o Git só roda subcomandos locais de leitura", () => {
    for (const sub of ["push", "fetch", "pull", "clone", "remote", "ls-remote", "commit", "config"]) {
      assert.throws(() => gitBuffer(".", [sub]), /não permitido/, sub);
    }
  });
});
