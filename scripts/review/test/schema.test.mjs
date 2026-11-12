import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assertSupported, loadSchema, validate } from "../lib/schema.mjs";

describe("schema v1", () => {
  it("o arquivo do contrato só usa palavras-chave suportadas e todos os $ref resolvem", () => {
    const schema = loadSchema();
    const refs = new Set();
    const collect = (node) => {
      if (Array.isArray(node)) node.forEach(collect);
      else if (node && typeof node === "object") {
        for (const [k, v] of Object.entries(node)) {
          if (k === "$ref") refs.add(v);
          else collect(v);
        }
      }
    };
    collect(schema);
    assert.ok(refs.size > 20, `refs encontradas: ${refs.size}`);
    for (const ref of refs) assert.doesNotThrow(() => validate(schema, null, ref), ref);
  });

  it("palavra-chave desconhecida no schema é erro (fail-closed)", () => {
    assert.throws(() => assertSupported({ type: "object", oneOf: [] }, "#"), /oneOf/);
    assert.throws(() => assertSupported({ $defs: { x: { if: {} } } }, "#"), /if/);
  });

  it("$ref inexistente é erro, não silêncio", () => {
    assert.throws(() => validate({ $ref: "#/$defs/nada" }, 1), /\$ref/);
  });

  it("aplica tipo, enum, padrão, tamanho, mínimo, campos extras e itens", () => {
    const s = {
      type: "object",
      additionalProperties: false,
      required: ["a", "b"],
      properties: {
        a: { type: ["integer", "null"], minimum: 1 },
        b: { type: "array", minItems: 1, items: { enum: ["x", "y"] } },
        c: { type: "string", pattern: "^[0-9a-f]{4}$", maxLength: 4 },
      },
    };
    assert.deepEqual(validate(s, { a: null, b: ["x"] }), []);
    assert.equal(validate(s, { a: 0, b: ["x"] }).length, 1);
    assert.equal(validate(s, { a: 1.5, b: ["x"] }).length, 1);
    assert.equal(validate(s, { a: 1, b: [] }).length, 1);
    assert.equal(validate(s, { a: 1, b: ["z"] }).length, 1);
    assert.equal(validate(s, { a: 1, b: ["x"], c: "zzzz" }).length, 1);
    assert.equal(validate(s, { a: 1, b: ["x"], d: 1 }).length, 1);
    assert.equal(validate(s, { b: ["x"] }).length, 1);
    assert.equal(validate(s, "texto").length, 1);
  });

  it("conta caracteres Unicode (não bytes) no tamanho", () => {
    assert.deepEqual(validate({ type: "string", maxLength: 3 }, "ção"), []);
    assert.deepEqual(validate({ type: "string", maxLength: 1 }, "🚀"), []);
  });
});
