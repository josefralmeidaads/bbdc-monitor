import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkResponse, DISCLAIMER, extractJson } from "../lib/check.mjs";
import { fingerprint } from "../lib/fingerprint.mjs";
import { loadSchema, validate } from "../lib/schema.mjs";

const C = (n) => n.repeat(40);
const S = (n) => n.repeat(64);
const fi = (path, symbol, category = "regressao") => ({ category, path, symbol });
const X = fi("apps/a.ts", "calculo do caixa"); // aberto P1
const Y = fi("apps/b.ts", "limite de rodadas"); // rejeitado_com_evidencia P2
const Z = fi("apps/a.ts", "nome confuso", "nome"); // revisor local, corrigido P3

function packet(overrides = {}) {
  return {
    schemaVersion: "1",
    kind: "jfa.audit-packet",
    project: "josefralmeidaads/bbdc-monitor",
    branch: "ticket/teste",
    baseCommit: C("a"),
    headCommit: C("b"),
    round: 1,
    objective: "Pacote sintético.",
    generatedAt: "2026-11-12T15:00:00.000Z",
    diff: {
      command: "git diff",
      fullSha256: S("c"),
      exportedSha256: S("d"),
      exportedBytes: 10,
      files: [
        { path: "apps/a.ts", status: "M", exported: true },
        { path: "apps/b.ts", status: "A", exported: true },
        { path: "CLAUDE.md", status: "M", exported: false, reason: "documento pessoal" },
      ],
    },
    lockedDecisions: [
      { id: "LD-001", title: "Aceita", status: "Aceito" },
      { id: "LD-002", title: "Antiga", status: "Substituído por LD-001" },
    ],
    tests: { executed: [], notExecuted: [] },
    localReviews: [{
      reviewer: "security-reviewer",
      summary: "ok",
      findings: [{ id: "R-1", fingerprint: fingerprint(Z), fingerprintInput: Z, severity: "P3", nature: "melhoria_opcional", file: "apps/a.ts", line: 3, evidence: "linha 3", failureScenario: "leitura", recommendation: "renomear", status: "corrigido" }],
    }],
    previousFindings: [
      { fingerprint: fingerprint(X), fingerprintInput: X, round: 1, severity: "P1", status: "aberto", evidence: "teste vermelho em a.test.ts" },
      { fingerprint: fingerprint(Y), fingerprintInput: Y, round: 1, severity: "P2", status: "rejeitado_com_evidencia", evidence: "log 1234abcd prova o limite" },
    ],
    sanitization: { policyVersion: "1", denylistTerms: 0, denylistWaived: true, acceptedHits: [], includedSensitive: [] },
    instructions: "Responda em JSON.",
    ...overrides,
  };
}

const NEW = fi("apps/b.ts", "texto do botao", "texto");
function finding(input, overrides = {}) {
  return {
    id: "GPT-1",
    fingerprint: fingerprint(input),
    fingerprintInput: input,
    severity: "P3",
    nature: "melhoria_opcional",
    file: input.path,
    line: 7,
    evidence: "trecho do diff",
    failureScenario: "leitor confunde",
    recommendation: "ajustar texto",
    decision: "novo",
    ...overrides,
  };
}

/** Resposta válida: X refutado, um P3 novo ⇒ APROVADO_COM_RESSALVAS. */
function response(overrides = {}) {
  return {
    schemaVersion: "1",
    kind: "jfa.audit-response",
    packetSha256: S("e"),
    baseCommit: C("a"),
    headCommit: C("b"),
    round: 1,
    findings: [
      finding(NEW),
      finding(X, { id: "GPT-2", severity: "P1", nature: "risco_potencial", decision: "rejeitado_por_evidencia" }),
    ],
    verdict: "APROVADO_COM_RESSALVAS",
    blockers: [],
    optionalImprovements: [fingerprint(NEW)],
    ...overrides,
  };
}

const run = (r = response(), p = packet()) => checkResponse({ packet: p, packetSha256: S("e"), response: r });
const errs = (result) => result.errors.join("\n");

describe("extractJson", () => {
  it("aceita JSON puro, com BOM ou num único bloco cercado; recusa prosa fora do JSON", () => {
    assert.deepEqual(extractJson('{"a":1}'), { a: 1 });
    assert.deepEqual(extractJson(`${String.fromCharCode(0xfeff)}{"a":1}`), { a: 1 });
    assert.deepEqual(extractJson('```json\n{"a":1}\n```'), { a: 1 });
    assert.throws(() => extractJson('Segue:\n{"a":1}'));
    assert.throws(() => extractJson('```json\n{"a":1}\n```\nobs final'));
  });
});

describe("checkResponse — base", () => {
  it("o pacote sintético é válido no schema", () => {
    assert.deepEqual(validate(loadSchema(), packet(), "#/$defs/packet"), []);
  });

  it("aceita uma resposta coerente e só informa o veredito técnico", () => {
    const r = run();
    assert.equal(r.valid, true, errs(r));
    assert.equal(r.expectedVerdict, "APROVADO_COM_RESSALVAS");
    assert.match(DISCLAIMER, /não autoriza commit, push, merge, deploy/);
    assert.equal("authorizes" in r, false);
  });
});

describe("checkResponse — schema", () => {
  const cases = {
    "campo obrigatório ausente": [(r) => { delete r.verdict; }, /obrigatório ausente: verdict/],
    "campo de autorização": [(r) => { r.authorizations = { push: true }; }, /não permitido: authorizations/],
    "gravidade inválida": [(r) => { r.findings[0].severity = "P4"; }, /severity: valor fora da lista/],
    "natureza inválida": [(r) => { r.findings[0].nature = "bug"; }, /nature: valor fora da lista/],
    "decisão inválida": [(r) => { r.findings[0].decision = "aceito"; }, /decision: valor fora da lista/],
    "status no lugar de decisão": [(r) => { r.findings[0].status = "aberto"; }, /não permitido: status/],
    "linha zero": [(r) => { r.findings[0].line = 0; }, /line: menor que 1/],
    "fingerprint malformada": [(r) => { r.findings[0].fingerprint = "XYZ"; }, /fingerprint: formato inválido/],
    "rodada 4": [(r) => { r.round = 4; }, /round: maior que 3/],
  };
  for (const [name, [mutate, expected]] of Object.entries(cases)) {
    it(`recusa: ${name}`, () => {
      const r = response();
      mutate(r);
      const result = run(r);
      assert.equal(result.valid, false);
      assert.match(errs(result), expected);
    });
  }
});

describe("checkResponse — vínculo com o pacote", () => {
  it("recusa hash do pacote, commits ou rodada diferentes", () => {
    assert.match(errs(run(response({ packetSha256: S("f") }))), /packetSha256/);
    assert.match(errs(run(response({ headCommit: C("c") }))), /headCommit/);
    assert.match(errs(run(response({ round: 2 }))), /rodada/);
  });

  it("recusa 3ª rodada sem autorização do investidor no pacote", () => {
    const p = packet({ round: 3, previousRound: { packetSha256: S("1"), diffSha256: S("2") } });
    assert.match(errs(run(response({ round: 3 }), p)), /3ª rodada/);
  });
});

describe("checkResponse — fingerprints e arquivos", () => {
  it("recusa fingerprint que não confere com fingerprintInput, e arquivo diferente do da fingerprint", () => {
    const r = response();
    r.findings[0].fingerprint = fingerprint(fi("apps/b.ts", "outro"));
    assert.match(errs(run(r)), /não confere/);
    const r2 = response();
    r2.findings[0].file = "apps/a.ts";
    assert.match(errs(run(r2)), /arquivo/);
  });

  it("a mesma fingerprint com outra linha é o mesmo achado (duplicado)", () => {
    const r = response();
    r.findings.push(finding(NEW, { id: "GPT-3", line: 99 }));
    assert.match(errs(run(r)), /duplicad/);
  });

  it("recusa id repetido", () => {
    const r = response();
    r.findings[1].id = "GPT-1";
    assert.match(errs(run(r)), /id repetido/);
  });

  it("recusa arquivo fora do pacote e arquivo excluído (o auditor não o viu)", () => {
    const out = fi("apps/zzz.ts", "x");
    assert.match(errs(run(response({ findings: [finding(out)], optionalImprovements: [fingerprint(out)] }))), /fora do pacote/);
    const excluded = fi("CLAUDE.md", "x");
    assert.match(errs(run(response({ findings: [finding(excluded)], optionalImprovements: [fingerprint(excluded)] }))), /não exportado/);
  });

  it("caminho com barra invertida é normalizado", () => {
    const winInput = { ...NEW, path: "apps\\b.ts" };
    const r = response();
    r.findings[0] = finding(winInput, { file: "apps\\b.ts" });
    assert.equal(run(r).valid, true, errs(run(r)));
  });
});

describe("checkResponse — estados", () => {
  it("novo com fingerprint já conhecida; ja_conhecido/rejeitado/divergência com fingerprint desconhecida", () => {
    const r = response();
    r.findings[1].decision = "novo";
    assert.match(errs(run(r)), /já conhecido/);
    for (const decision of ["ja_conhecido", "rejeitado_por_evidencia", "divergencia"]) {
      const r2 = response();
      r2.findings[0].decision = decision;
      assert.match(errs(run(r2)), /desconhecid/, decision);
    }
  });

  it("divergência contra rejeitado_com_evidencia exige fato novo, e fato novo não pode repetir a evidência anterior", () => {
    const div = (extra) => response({
      findings: [finding(Y, { id: "GPT-1", severity: "P2", nature: "defeito_comprovado", decision: "divergencia", ...extra })],
      optionalImprovements: [fingerprint(Y)],
    });
    assert.match(errs(run(div({}))), /fato novo/);
    assert.match(errs(run(div({ newFact: { description: "mesmo log de antes citado", reference: "log 1234abcd" } }))), /já estava no pacote/);
    const ok = run(div({ newFact: { description: "teste novo falha no commit analisado", reference: "sha256 99ffee00 do log r2" } }));
    // X (aberto, P1) não foi mencionado: continua bloqueando.
    assert.match(errs(ok), /veredito/);
    assert.equal(ok.expectedVerdict, "BLOQUEADO");
  });

  it("contestar decisão protegida exige fato novo; decisão fora do pacote é erro; substituída gera aviso", () => {
    const base = (extra) => response({ findings: [finding(NEW, { ...extra }), finding(X, { id: "GPT-2", severity: "P1", nature: "risco_potencial", decision: "rejeitado_por_evidencia" })] });
    assert.match(errs(run(base({ contestsDecision: "LD-001" }))), /LD-001.*fato novo/);
    assert.equal(run(base({ contestsDecision: "LD-001", newFact: { description: "medição nova contradiz a decisão", reference: "medicao 2026-11-13 10:00" } })).valid, true);
    assert.match(errs(run(base({ contestsDecision: "LD-999", newFact: { description: "qualquer fato novo aqui", reference: "ref-1" } }))), /LD-999/);
    assert.match(run(base({ contestsDecision: "LD-002", newFact: { description: "qualquer fato novo aqui", reference: "ref-1" } })).warnings.join("\n"), /substituída/);
  });

  it("natureza × gravidade: risco potencial não é P0; melhoria opcional é P3 salvo regra citada", () => {
    const r = response();
    r.findings[0] = finding(NEW, { severity: "P0", nature: "risco_potencial" });
    assert.match(errs(run(r)), /risco potencial/);
    const r2 = response();
    r2.findings[0] = finding(NEW, { severity: "P2", nature: "melhoria_opcional" });
    assert.match(errs(run(r2)), /melhoria opcional/);
    const r3 = response({ optionalImprovements: [fingerprint(NEW)] });
    r3.findings[0] = finding(NEW, { severity: "P2", nature: "melhoria_opcional", rule: "CLAUDE.md §Qualidade" });
    assert.equal(run(r3).valid, true, errs(run(r3)));
  });
});

describe("checkResponse — veredito", () => {
  it("APROVADO com P0 novo em aberto é incompatível", () => {
    const r = response({ verdict: "APROVADO", optionalImprovements: [] });
    r.findings[0] = finding(NEW, { severity: "P0", nature: "defeito_comprovado" });
    const result = run(r);
    assert.equal(result.expectedVerdict, "BLOQUEADO");
    assert.match(errs(result), /veredito/);
  });

  it("achado conhecido em aberto e omitido pelo auditor continua contando", () => {
    const r = response({ findings: [finding(NEW)] });
    assert.equal(run(r).expectedVerdict, "BLOQUEADO");
  });

  it("blockers precisa listar exatamente os P0/P1 em aberto", () => {
    const r = response({ findings: [finding(NEW), finding(X, { id: "GPT-2", severity: "P1", nature: "defeito_comprovado", decision: "ja_conhecido" })], verdict: "BLOQUEADO", blockers: [] });
    assert.match(errs(run(r)), /blockers/);
    r.blockers = [fingerprint(X)];
    assert.equal(run(r).valid, true, errs(run(r)));
  });

  it("texto que sugere autorização operacional gera aviso (veredito é só técnico)", () => {
    const r = response({ notes: "Autorizo o push e o merge." });
    const result = run(r);
    assert.equal(result.valid, true);
    assert.match(result.warnings.join("\n"), /autorização/);
  });
});
