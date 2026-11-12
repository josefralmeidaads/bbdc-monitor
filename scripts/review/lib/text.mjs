// Normalização de texto compartilhada (fingerprint, lista local de termos, varredura de campos).

// eslint-disable-next-line no-control-regex
export const CONTROL_CHARS = /[\u0000-\u001f\u007f]/u;

/** NFKD, sem marcas diacríticas, minúsculas; tudo fora de [a-z0-9] ASCII vira um espaço; pontas aparadas. */
export function foldText(value) {
  return value
    .normalize("NFKD")
    .replace(/\p{M}+/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Todas as strings de um valor JSON, com o caminho de cada uma: [[caminho, texto]]. */
export function collectStrings(value, path = "$", out = []) {
  if (typeof value === "string") out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => collectStrings(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) collectStrings(v, `${path}.${k}`, out);
  return out;
}
