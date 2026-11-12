// Validador do subconjunto de JSON Schema usado em specs/review/schema/audit.v1.schema.json.
// Sem dependência externa. Fail-closed: palavra-chave desconhecida no schema = erro.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const SCHEMA_PATH = fileURLToPath(new URL("../../../specs/review/schema/audit.v1.schema.json", import.meta.url));

const ANNOTATIONS = new Set(["$schema", "$id", "title", "description", "$comment", "$defs", "default", "examples"]);
const KEYWORDS = new Set([
  "type", "properties", "required", "additionalProperties", "enum", "const", "pattern",
  "minLength", "maxLength", "minimum", "maximum", "items", "minItems", "maxItems", "$ref",
]);

export function loadSchema(path = SCHEMA_PATH) {
  const schema = JSON.parse(readFileSync(path, "utf8"));
  assertSupported(schema, "#");
  return schema;
}

/** Garante que o schema só usa palavras-chave que este validador entende. */
export function assertSupported(node, at) {
  if (typeof node !== "object" || node === null || Array.isArray(node)) return;
  for (const [key, value] of Object.entries(node)) {
    if (key === "$defs" || key === "properties") {
      for (const [name, sub] of Object.entries(value)) assertSupported(sub, `${at}/${key}/${name}`);
      continue;
    }
    if (ANNOTATIONS.has(key)) continue;
    if (!KEYWORDS.has(key)) throw new Error(`Palavra-chave não suportada no schema em ${at}: "${key}"`);
    if (key === "items" || key === "additionalProperties") assertSupported(value, `${at}/${key}`);
  }
}

function resolveRef(root, ref) {
  if (!ref.startsWith("#/")) throw new Error(`$ref externo não suportado: ${ref}`);
  let node = root;
  for (const raw of ref.slice(2).split("/")) {
    const part = raw.replace(/~1/g, "/").replace(/~0/g, "~");
    if (typeof node !== "object" || node === null || !Object.hasOwn(node, part)) throw new Error(`$ref não encontrado: ${ref}`);
    node = node[part];
  }
  return node;
}

function typeOf(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number") return Number.isInteger(value) ? "integer" : "number";
  return typeof value;
}

function typeMatches(expected, value) {
  const actual = typeOf(value);
  return expected === actual || (expected === "number" && actual === "integer");
}

/**
 * Valida `data` contra `schema` (ou contra o ponteiro `pointer`, ex. "#/$defs/response").
 * Devolve a lista de erros (vazia = válido). Cada erro: { path, message }.
 */
export function validate(schema, data, pointer = "#") {
  const errors = [];
  const start = pointer === "#" ? schema : resolveRef(schema, pointer);
  walk(schema, start, data, "$", errors);
  return errors;
}

function walk(root, node, value, path, errors) {
  if (node.$ref) {
    walk(root, resolveRef(root, node.$ref), value, path, errors);
    return;
  }
  if (node.type !== undefined) {
    const types = Array.isArray(node.type) ? node.type : [node.type];
    if (!types.some((t) => typeMatches(t, value))) {
      errors.push({ path, message: `tipo esperado ${types.join("|")}, recebido ${typeOf(value)}` });
      return;
    }
  }
  if ("const" in node && JSON.stringify(node.const) !== JSON.stringify(value)) {
    errors.push({ path, message: `valor deve ser ${JSON.stringify(node.const)}` });
  }
  if (node.enum && !node.enum.some((e) => JSON.stringify(e) === JSON.stringify(value))) {
    errors.push({ path, message: `valor fora da lista (aceitos: ${node.enum.join(", ")})` });
  }
  if (typeof value === "string") {
    const length = [...value].length;
    if (node.minLength !== undefined && length < node.minLength) errors.push({ path, message: `texto curto demais (mín. ${node.minLength})` });
    if (node.maxLength !== undefined && length > node.maxLength) errors.push({ path, message: `texto longo demais (máx. ${node.maxLength})` });
    if (node.pattern !== undefined && !new RegExp(node.pattern, "u").test(value)) errors.push({ path, message: `formato inválido (padrão ${node.pattern})` });
  }
  if (typeof value === "number") {
    if (node.minimum !== undefined && value < node.minimum) errors.push({ path, message: `menor que ${node.minimum}` });
    if (node.maximum !== undefined && value > node.maximum) errors.push({ path, message: `maior que ${node.maximum}` });
  }
  if (Array.isArray(value)) {
    if (node.minItems !== undefined && value.length < node.minItems) errors.push({ path, message: `itens de menos (mín. ${node.minItems})` });
    if (node.maxItems !== undefined && value.length > node.maxItems) errors.push({ path, message: `itens demais (máx. ${node.maxItems})` });
    if (node.items) value.forEach((item, i) => walk(root, node.items, item, `${path}[${i}]`, errors));
  }
  if (typeOf(value) === "object") {
    const props = node.properties ?? {};
    for (const key of node.required ?? []) {
      if (!Object.hasOwn(value, key)) errors.push({ path, message: `campo obrigatório ausente: ${key}` });
    }
    for (const [key, sub] of Object.entries(value)) {
      if (Object.hasOwn(props, key)) walk(root, props[key], sub, `${path}.${key}`, errors);
      else if (node.additionalProperties === false) errors.push({ path, message: `campo não permitido: ${key}` });
      else if (typeof node.additionalProperties === "object") walk(root, node.additionalProperties, sub, `${path}.${key}`, errors);
    }
  }
}
