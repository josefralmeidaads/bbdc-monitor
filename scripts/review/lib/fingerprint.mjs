// Fingerprint determinística de achados (protocolo §8.3, contrato v1).
// fingerprint = primeiros 12 hex de sha256("fp1|" + categoria + "|" + caminho + "|" + símbolo), UTF-8.
// A linha do arquivo NUNCA entra. Mesmo achado ⇒ mesma fingerprint em qualquer sistema operacional.
import { createHash } from "node:crypto";
import { CONTROL_CHARS, foldText } from "./text.mjs";

/** Categoria e símbolo: foldText (sem acentos, minúsculas, fora de [a-z0-9] ASCII ⇒ espaço). Vazio depois disso = erro. */
export function normalizeText(value) {
  if (typeof value !== "string") throw new TypeError("texto da fingerprint deve ser string");
  const out = foldText(value);
  if (out === "") throw new Error(`texto da fingerprint vazio depois da normalização: ${JSON.stringify(value)}`);
  return out;
}

/**
 * Caminho relativo ao repositório: NFC, "\\" ⇒ "/", sem "./" inicial, barras repetidas colapsadas.
 * Recusa caminho absoluto, unidade do Windows, "." ou "..", e caracteres de controle. Maiúsculas são mantidas (o Git diferencia).
 */
export function normalizePath(value) {
  if (typeof value !== "string") throw new TypeError("caminho deve ser string");
  if (CONTROL_CHARS.test(value)) throw new Error("caminho com caractere de controle");
  let p = value.normalize("NFC").replace(/\\/g, "/").replace(/\/{2,}/g, "/");
  while (p.startsWith("./")) p = p.slice(2);
  if (p.endsWith("/")) p = p.slice(0, -1);
  if (p === "" || p.startsWith("/") || /^[A-Za-z]:/.test(p)) throw new Error(`caminho deve ser relativo ao repositório: ${JSON.stringify(value)}`);
  if (p.split("/").some((seg) => seg === ".." || seg === ".")) throw new Error(`caminho com "." ou "..": ${JSON.stringify(value)}`);
  return p;
}

export function fingerprintKey({ category, path, symbol }) {
  return `fp1|${normalizeText(category)}|${normalizePath(path)}|${normalizeText(symbol)}`;
}

export function fingerprint(input) {
  return createHash("sha256").update(fingerprintKey(input), "utf8").digest("hex").slice(0, 12);
}
