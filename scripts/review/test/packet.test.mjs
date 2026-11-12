import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { fingerprint } from "../lib/fingerprint.mjs";
import { verifyManifest } from "../lib/manifest.mjs";
import { buildPacket, parseLockedDecisions, writePacket } from "../lib/packet.mjs";
import { loadSchema, validate } from "../lib/schema.mjs";
import { commitAll, git, synthetic, tempDir, tempRepo, writeFiles } from "./helpers.mjs";

const sha = (data) => createHash("sha256").update(data).digest("hex");
const here = dirname(fileURLToPath(import.meta.url));
const NOW = new Date("2026-11-12T15:00:00.000Z");
const schema = loadSchema();

const DECISIONS = [
  "## A. Sintéticas",
  "### LD-001 — Decisão sintética aceita",
  "- **Status:** Aceito · **Data:** 01/01/2026 · **Escopo:** teste.",
  "- **Reabrir só se:** o investidor decidir.",
  "",
  "### LD-002 — Decisão sintética substituída",
  "- **Status:** Substituído por LD-001 · **Data:** 01/01/2026",
  "",
  "| ID | Proposta | Fonte | Status do arquivo |",
  "|---|---|---|---|",
  "| LD-003 | Proposta sintética | ADR-9999 | Proposto (pendente) |",
  "",
].join("\n");

/** Repositório com um commit-base e um commit analisado; devolve { repo, base, head }. */
function scenario(headFiles, baseFiles = {}) {
  const repo = tempRepo();
  writeFiles(repo, { "apps/a.ts": "export const a = 1;\n", "specs/review/locked-decisions.md": DECISIONS, ...baseFiles });
  const base = commitAll(repo, "base");
  writeFiles(repo, headFiles);
  const head = commitAll(repo, "head");
  return { repo, base, head };
}

function logsWith(content = "462/462 passed\n") {
  const dir = tempDir("jfa-review-logs-");
  writeFileSync(join(dir, "unit.log"), content);
  return { dir, hash: sha(content) };
}

function input(overrides = {}) {
  return {
    schemaVersion: "1",
    kind: "jfa.audit-input",
    objective: "Alteração sintética para testar o pacote.",
    round: 1,
    lockedDecisionIds: ["LD-001"],
    tests: { executed: [], notExecuted: [{ command: "pnpm test:integration", reason: "sem PostgreSQL no teste", risk: "baixo" }] },
    localReviews: [],
    previousFindings: [],
    ...overrides,
  };
}

function build(s, overrides = {}) {
  return buildPacket({ repo: s.repo, base: s.base, head: s.head, branch: "ticket/teste", input: input(), now: NOW, denylistWaived: true, ...overrides });
}

describe("buildPacket — caminho feliz", () => {
  it("monta um pacote válido no schema, determinístico e com os arquivos classificados", () => {
    const s = scenario({
      "apps/a.ts": "export const a = 2;\n",
      "docs/meu arquivo 'ção' 🚀.md": "texto comum\n",
      "CLAUDE.md": "instruções\n",
      "img/tela.png": Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01, 0x02]),
    });
    const r1 = build(s);
    assert.equal(r1.ok, true, JSON.stringify(r1.errors));
    assert.deepEqual(validate(schema, r1.packet, "#/$defs/packet"), []);
    const r2 = build(s);
    assert.deepEqual(r2.packet, r1.packet, "mesma entrada ⇒ mesmo pacote");
    assert.equal(r2.patch.equals(r1.patch), true);

    const byPath = Object.fromEntries(r1.packet.diff.files.map((f) => [f.path, f]));
    assert.equal(byPath["apps/a.ts"].exported, true);
    assert.equal(byPath["docs/meu arquivo 'ção' 🚀.md"].exported, true);
    assert.equal(byPath["CLAUDE.md"].exported, false);
    assert.match(byPath["CLAUDE.md"].reason, /pessoais/);
    assert.equal(byPath["img/tela.png"].exported, false);
    assert.match(byPath["img/tela.png"].reason, /binário/);

    const text = r1.patch.toString("utf8");
    assert.ok(!r1.patch.includes(0), "sem byte NUL no patch exportado");
    assert.ok(!text.includes("GIT binary patch"));
    assert.ok(!text.includes("instruções"), "conteúdo do CLAUDE.md não sai");
    assert.equal(r1.packet.diff.exportedSha256, sha(r1.patch));
    assert.notEqual(r1.packet.diff.exportedSha256, r1.packet.diff.fullSha256);
    assert.deepEqual(r1.packet.lockedDecisions, [{ id: "LD-001", title: "Decisão sintética aceita", status: "Aceito", reopenOnlyIf: "o investidor decidir." }]);
  });

  it("sem exclusões, o patch exportado é o diff completo (mesmo hash)", () => {
    const s = scenario({ "apps/a.ts": "export const a = 3;\n", "apps/b.ts": "export const b = 1;\n" });
    const r = build(s);
    assert.equal(r.ok, true, JSON.stringify(r.errors));
    assert.equal(r.packet.diff.exportedSha256, r.packet.diff.fullSha256);
  });

  it("o hash do diff não depende da configuração Git de quem roda (ordem, prefixo, contexto)", () => {
    const s = scenario({ "apps/a.ts": "export const a = 12;\n", "apps/b.ts": "export const b = 2;\n" });
    const before = build(s);
    writeFiles(s.repo, { "order.txt": "apps/b.ts\napps/a.ts\n" });
    git(s.repo, "config", "diff.orderFile", "order.txt");
    git(s.repo, "config", "diff.noprefix", "true");
    git(s.repo, "config", "diff.context", "10");
    const after = build(s);
    assert.equal(after.ok, true, JSON.stringify(after.errors));
    assert.equal(after.packet.diff.fullSha256, before.packet.diff.fullSha256);
    assert.equal(after.packet.diff.exportedSha256, before.packet.diff.exportedSha256);
  });

  it("verifica o hash real de cada log de teste executado", () => {
    const s = scenario({ "apps/a.ts": "export const a = 4;\n" });
    const logs = logsWith();
    const executed = [{ command: "pnpm test", exitCode: 0, result: "462/462", startedAt: "2026-11-12T14:00:00Z", finishedAt: "2026-11-12T14:01:00Z", commit: s.head, logFile: "unit.log", logSha256: logs.hash }];
    const ok = build(s, { input: input({ tests: { executed, notExecuted: [] } }), logsDir: logs.dir });
    assert.equal(ok.ok, true, JSON.stringify(ok.errors));
    assert.equal(ok.packet.tests.executed[0].verified, true);

    const wrong = build(s, { input: input({ tests: { executed: [{ ...executed[0], logSha256: "0".repeat(64) }], notExecuted: [] } }), logsDir: logs.dir });
    assert.equal(wrong.ok, false);
    assert.match(wrong.errors.join("\n"), /hash do log/i);

    const noDir = build(s, { input: input({ tests: { executed, notExecuted: [] } }) });
    assert.equal(noDir.ok, false);
    assert.match(noDir.errors.join("\n"), /--logs-dir/);
  });
});

describe("buildPacket — fail-closed", () => {
  it("recusa arquivos proibidos no diff (.env, dump), mesmo que o resto esteja ok", () => {
    for (const file of [".env", "infra/banco.dump", "logs/run.log"]) {
      const r = build(scenario({ [file]: "X=1\n" }));
      assert.equal(r.ok, false, file);
      assert.match(r.errors.join("\n"), /bloqueado/i, file);
    }
  });

  it("recusa conteúdo com credencial sintética (bloqueio duro, sem opção de aceitar)", () => {
    const s = scenario({ "apps/a.ts": `export const k = "${synthetic.githubToken()}";\n` });
    const r = build(s);
    assert.equal(r.ok, false);
    const hardIds = r.hits.filter((h) => h.kind === "hard").map((h) => h.id);
    assert.ok(hardIds.length > 0);
    const again = build(s, { acceptHits: hardIds });
    assert.equal(again.ok, false, "achado duro não é aceitável");
    assert.ok(!JSON.stringify(r).includes(synthetic.githubToken()), "o resultado não repete o segredo");
  });

  it("conteúdo suspeito (e-mail) bloqueia até o operador aceitar o id exato; o aceite fica registrado", () => {
    const s = scenario({ "apps/a.ts": `// contato: ${synthetic.email()}\n` });
    const r = build(s);
    assert.equal(r.ok, false);
    const ids = r.hits.map((h) => h.id);
    const accepted = build(s, { acceptHits: ids });
    assert.equal(accepted.ok, true, JSON.stringify(accepted.errors));
    assert.deepEqual(accepted.packet.sanitization.acceptedHits, ids);
  });

  it("varre também os textos da entrada (objetivo), não só o diff", () => {
    const s = scenario({ "apps/a.ts": "export const a = 5;\n" });
    const r = build(s, { input: input({ objective: `objetivo com ${synthetic.openaiKey()}` }) });
    assert.equal(r.ok, false);
  });

  it("lista local de termos bloqueia sem expor o termo", () => {
    const s = scenario({ "apps/a.ts": "// responsável: Fulano Sintético de Tal\n" });
    const r = build(s, { denylist: ["fulano sintetico de tal"] });
    assert.equal(r.ok, false);
    assert.ok(!JSON.stringify(r).toLowerCase().includes("fulano"));
  });

  it("recusa pacote vazio (base = head) e pacote em que nada é exportável", () => {
    const s = scenario({ "apps/a.ts": "export const a = 6;\n" });
    const same = build(s, { base: s.head });
    assert.equal(same.ok, false);
    assert.match(same.errors.join("\n"), /vazio/i);
    const onlyExcluded = build(scenario({ "CLAUDE.md": "x\n" }));
    assert.equal(onlyExcluded.ok, false);
    assert.match(onlyExcluded.errors.join("\n"), /nada exportável/i);
  });

  it("recusa mesmo diff já auditado, 3ª rodada sem autorização e 2ª rodada sem referência à anterior", () => {
    const s = scenario({ "apps/a.ts": "export const a = 7;\n" });
    const first = build(s);
    const same = build(s, { input: input({ round: 2, previousRound: { packetSha256: "a".repeat(64), diffSha256: first.packet.diff.fullSha256 } }) });
    assert.match(same.errors.join("\n"), /mesmo diff/i);
    const third = build(s, { input: input({ round: 3, previousRound: { packetSha256: "a".repeat(64), diffSha256: "b".repeat(64) } }) });
    assert.match(third.errors.join("\n"), /3ª rodada/i);
    const second = build(s, { input: input({ round: 2 }) });
    assert.match(second.errors.join("\n"), /previousRound/);
  });

  it("recusa achado anterior com fingerprint que não confere ou duplicada, e decisão inexistente", () => {
    const s = scenario({ "apps/a.ts": "export const a = 8;\n" });
    const fi = { category: "regressao", path: "apps/a.ts", symbol: "a" };
    const prev = { fingerprint: fingerprint(fi), fingerprintInput: fi, round: 1, severity: "P2", status: "aberto", evidence: "diff linha 1" };
    assert.equal(build(s, { input: input({ previousFindings: [prev] }) }).ok, true);
    const bad = build(s, { input: input({ previousFindings: [{ ...prev, fingerprint: "0".repeat(12) }] }) });
    assert.match(bad.errors.join("\n"), /fingerprint/i);
    const dup = build(s, { input: input({ previousFindings: [prev, prev] }) });
    assert.match(dup.errors.join("\n"), /duplicad/i);
    const ld = build(s, { input: input({ lockedDecisionIds: ["LD-999"] }) });
    assert.match(ld.errors.join("\n"), /LD-999/);
  });

  it("recusa entrada fora do schema", () => {
    const s = scenario({ "apps/a.ts": "export const a = 9;\n" });
    const r = build(s, { input: { ...input(), authorizations: { push: true } } });
    assert.equal(r.ok, false);
    assert.match(r.errors.join("\n"), /authorizations/);
  });
});

describe("parseLockedDecisions", () => {
  it("lê títulos, status e condição de reabertura, inclusive de tabela", () => {
    const map = parseLockedDecisions(DECISIONS);
    assert.equal(map.get("LD-002").status, "Substituído por LD-001");
    assert.equal(map.get("LD-003").status, "Proposto (pendente)");
    assert.equal(map.get("LD-003").title, "Proposta sintética");
  });

  it("remove o negrito do Markdown do status", () => {
    const map = parseLockedDecisions("### LD-010 — X\n- **Status:** Aceito; **medição ainda não implementada** · **Data:** 12/11/2026\n");
    assert.equal(map.get("LD-010").status, "Aceito; medição ainda não implementada");
  });

  it("lê o registro real do repositório sem perder decisões", () => {
    const text = readFileSync(join(here, "../../../specs/review/locked-decisions.md"), "utf8");
    const map = parseLockedDecisions(text);
    assert.ok(map.size >= 44, `esperado ≥ 44 decisões, lidas ${map.size}`);
    assert.equal(map.get("LD-042").status.startsWith("Aceito"), true);
    assert.match(map.get("LD-031").status, /^Substituído por LD-016/);
    assert.match(map.get("LD-038").status, /^Proposto/);
  });
});

describe("writePacket + manifesto", () => {
  function written() {
    const s = scenario({ "apps/a.ts": "export const a = 10;\n" });
    const result = build(s);
    const out = join(tempDir(), "pacote");
    const info = writePacket({ result, outDir: out, repo: s.repo });
    return { s, result, out, info };
  }

  it("grava os artefatos com manifesto SHA-256 conferível", () => {
    const { out, info } = written();
    assert.deepEqual(readdirSync(out).sort(), ["MANIFESTO.sha256", "PROMPT.md", "audit.v1.schema.json", "diff.patch", "packet.json"]);
    assert.equal(info.packetSha256, sha(readFileSync(join(out, "packet.json"))));
    assert.deepEqual(verifyManifest(out), { ok: true, errors: [] });
    assert.match(readFileSync(join(out, "PROMPT.md"), "utf8"), new RegExp(info.packetSha256));
  });

  it("acusa artefato adulterado e arquivo extra fora do manifesto", () => {
    const { out } = written();
    writeFileSync(join(out, "diff.patch"), "adulterado\n");
    assert.equal(verifyManifest(out).ok, false);
    const { out: out2 } = written();
    writeFileSync(join(out2, "extra.log"), "x");
    assert.match(verifyManifest(out2).errors.join("\n"), /extra\.log/);
  });

  it("recusa gravar dentro do repositório ou em pasta já ocupada", () => {
    const s = scenario({ "apps/a.ts": "export const a = 11;\n" });
    const result = build(s);
    assert.throws(() => writePacket({ result, outDir: join(s.repo, "pacote"), repo: s.repo }), /dentro do repositório/);
    const busy = tempDir();
    mkdirSync(join(busy, "x"));
    assert.throws(() => writePacket({ result, outDir: busy, repo: s.repo }), /não está vazia/);
  });

  it("não grava pacote recusado", () => {
    const s = scenario({ ".env": "A=1\n" });
    assert.throws(() => writePacket({ result: build(s), outDir: join(tempDir(), "p"), repo: s.repo }), /recusado/);
  });
});
