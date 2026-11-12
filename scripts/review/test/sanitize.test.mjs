import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classifyPath, isBinary, prepareDenylist, scanText } from "../lib/sanitize.mjs";
import { synthetic } from "./helpers.mjs";

describe("classifyPath — política por caminho (fail-closed)", () => {
  it("bloqueia o pacote inteiro para segredos, dumps, logs e pastas de backup", () => {
    for (const p of [".env", "apps/api/.env.local", ".ENV", "infra/x.dump", "bkp/db.dump.1", "dados.sql", "certs/server.pem",
      "chave.key", "id_rsa", "rede/captura.har", "logs/run.log", "../BBDC_BACKUPS/a.txt", "x/BBDC_REVIEWS/y.json", "apps/mt5-bridge/.venv/x.py"]) {
      assert.equal(classifyPath(p).action, "block", p);
    }
  });

  it("exclui (sem exportar, listando o motivo) os documentos com dados pessoais/financeiros", () => {
    for (const p of ["CLAUDE.md", "CLAUDE_MASTER_BBDC_MONITOR_TYPEORM_XP_COMPLETO.md", "specs/handoffs/RETOMADA.md",
      "specs/research/2026-11-11-r06-trust-and-xp-parity.md", "specs/evidence/36-tela-posicao/a.png"]) {
      assert.equal(classifyPath(p).action, "exclude", p);
    }
  });

  it("exporta código e documentação comuns, inclusive .env.example (que ainda passa pela varredura de conteúdo)", () => {
    for (const p of ["apps/web/src/a.ts", "specs/adr/0010-mt5-realtime-via-broker.md", ".env.example", "docs/x y/ção.md"]) {
      assert.equal(classifyPath(p).action, "export", p);
    }
  });

  it("bloqueia nome de arquivo com caractere de controle", () => {
    assert.equal(classifyPath("a\nb.ts").action, "block");
  });
});

describe("isBinary", () => {
  it("detecta byte NUL e aceita UTF-8 comum", () => {
    assert.equal(isBinary(Buffer.from([0x50, 0x4e, 0x00, 0x47])), true);
    assert.equal(isBinary(Buffer.from("ação ✓ texto", "utf8")), false);
  });
});

describe("scanText — conteúdo, não só nome", () => {
  const hard = ["openaiKey", "githubToken", "awsKey", "jwt", "privateKey", "bearer", "sessionCookie"];
  for (const name of hard) {
    it(`bloqueio duro: ${name}`, () => {
      const hits = scanText(`linha 1\n+ valor ${synthetic[name]()}\n`, { source: "f.ts" });
      assert.ok(hits.length > 0, "deveria acusar");
      assert.ok(hits.every((h) => h.kind === "hard"), JSON.stringify(hits));
    });
  }

  for (const name of ["envLine", "passwordLiteral", "email", "cpf"]) {
    it(`suspeito (revisável): ${name}`, () => {
      const hits = scanText(synthetic[name](), { source: "f.ts" });
      assert.ok(hits.length > 0);
      assert.ok(hits.some((h) => h.kind === "review"));
    });
  }

  it("não acusa código comum de autenticação nem nomes de cabeçalho com variável", () => {
    const code = ['password: z.string().min(8),', 'headers: { "x-csrf-token": csrf },', "const token = await createToken();", "sha256 a29637189529cdf787a48cffbf26230ad3d56593e7d1e6c16ec0168d8786725e"].join("\n");
    assert.deepEqual(scanText(code, { source: "f.ts" }), []);
  });

  it("termos da lista local (denylist) bloqueiam com acento e caixa normalizados, sem expor o termo", () => {
    const hits = scanText("Responsável: JOSÉ da Silva", { source: "f.md", terms: prepareDenylist(["jose da silva"]) });
    assert.equal(hits.length, 1);
    assert.equal(hits[0].kind, "hard");
    assert.equal(hits[0].rule, "denylist");
    assert.ok(!JSON.stringify(hits[0]).toLowerCase().includes("silva"), "o achado não pode repetir o termo");
  });

  it("o trecho exibido mascara o segredo e o id é estável", () => {
    const text = `x ${synthetic.githubToken()}`;
    const [a] = scanText(text, { source: "f.ts" });
    const [b] = scanText(text, { source: "f.ts" });
    assert.equal(a.id, b.id);
    assert.match(a.id, /^[0-9a-f]{12}$/);
    assert.ok(!a.excerpt.includes(synthetic.githubToken()));
    assert.equal(a.id, "c0190c0eae2b", "valor de referência calculado à parte (Python hashlib)");
  });
});
