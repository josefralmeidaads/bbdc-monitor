import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fingerprint, fingerprintKey, normalizePath, normalizeText } from "../lib/fingerprint.mjs";

const base = { category: "Violação de ADR", path: "specs/adr/0010-mt5-realtime-via-broker.md", symbol: "RealtimeCollector a cada 5 s" };

describe("fingerprint — determinística e independente da linha e do SO", () => {
  it("valor de referência calculado à parte (Python hashlib), não pelo código", () => {
    assert.equal(fingerprint(base), "c4c5131b5633");
    assert.equal(fingerprint({ category: "segredo exposto", path: "apps\\api\\src\\ção.ts", symbol: "Token em texto" }), "319823e89b3f");
  });

  it("a linha nunca entra: mesmo achado em outra linha = mesma fingerprint", () => {
    assert.equal(fingerprint({ ...base, line: 10 }), fingerprint({ ...base, line: 999 }));
  });

  it("caminho Windows e Linux dão o mesmo resultado; ./ e barras repetidas são removidos", () => {
    assert.equal(fingerprint({ ...base, path: "specs\\adr\\0010-mt5-realtime-via-broker.md" }), fingerprint(base));
    assert.equal(normalizePath(".\\specs//adr\\x.md"), "specs/adr/x.md");
  });

  it("Unicode: NFC × NFD no caminho e acentos/caixa/pontuação no texto não mudam a fingerprint", () => {
    const nfc = "docs/seção.md".normalize("NFC");
    const nfd = "docs/seção.md".normalize("NFD");
    assert.notEqual(nfc, nfd);
    assert.equal(normalizePath(nfd), normalizePath(nfc));
    assert.equal(fingerprint({ ...base, category: "  VIOLACAO — de   ADR!! " }), fingerprint(base));
    assert.equal(normalizeText("Ｒｅａｌｔｉｍｅ"), "realtime");
  });

  it("caixa do caminho é preservada (o Git diferencia)", () => {
    assert.notEqual(fingerprint({ ...base, path: "A.ts" }), fingerprint({ ...base, path: "a.ts" }));
  });

  it("nomes incomuns (espaço, aspas, emoji) são aceitos e estáveis", () => {
    const odd = { ...base, path: "docs/meu arquivo 'x' 🚀.md" };
    assert.equal(fingerprint(odd), "83ca70aa4165", "valor de referência calculado à parte (Python hashlib)");
    assert.match(fingerprintKey(odd), /^fp1\|violacao de adr\|docs\/meu arquivo 'x' 🚀\.md\|/);
  });

  it("recusa caminho absoluto, unidade do Windows, .., controle e texto vazio", () => {
    for (const p of ["/etc/passwd", "C:\\x\\y.ts", "c:/x.ts", "../fora.ts", "a/../b.ts", "a\nb.ts"]) {
      assert.throws(() => normalizePath(p), undefined, p);
    }
    assert.throws(() => fingerprint({ ...base, symbol: "!!!" }));
  });
});
