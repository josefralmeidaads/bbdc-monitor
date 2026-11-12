// MANIFESTO.sha256 no formato do `sha256sum` ("<hash>  <arquivo>"), conferível também por `sha256sum -c`.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export const MANIFEST_NAME = "MANIFESTO.sha256";

export const sha256 = (data) => createHash("sha256").update(data).digest("hex");

export function writeManifest(dir, names) {
  const lines = [...names].sort().map((name) => `${sha256(readFileSync(join(dir, name)))}  ${name}`);
  writeFileSync(join(dir, MANIFEST_NAME), `${lines.join("\n")}\n`);
}

/** Confere cada hash e recusa arquivo ausente, adulterado ou fora do manifesto. */
export function verifyManifest(dir) {
  const errors = [];
  const manifestPath = join(dir, MANIFEST_NAME);
  if (!existsSync(manifestPath)) return { ok: false, errors: [`${MANIFEST_NAME} ausente em ${dir}`] };
  const listed = new Set();
  for (const raw of readFileSync(manifestPath, "utf8").split(/\r?\n/)) {
    if (raw === "") continue;
    const m = raw.match(/^([0-9a-f]{64}) {2}([A-Za-z0-9._-]+)$/);
    if (!m) {
      errors.push(`linha inválida no manifesto: ${JSON.stringify(raw.slice(0, 80))}`);
      continue;
    }
    const [, expected, name] = m;
    listed.add(name);
    const file = join(dir, name);
    if (!existsSync(file)) errors.push(`arquivo do manifesto ausente: ${name}`);
    else if (sha256(readFileSync(file)) !== expected) errors.push(`hash não confere: ${name}`);
  }
  for (const name of readdirSync(dir)) {
    if (name !== MANIFEST_NAME && !listed.has(name)) errors.push(`arquivo fora do manifesto: ${name}`);
  }
  return { ok: errors.length === 0, errors };
}
