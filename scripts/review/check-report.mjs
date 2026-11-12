#!/usr/bin/env node
// Valida a resposta JSON do auditor externo contra o pacote. Só lê arquivos; não grava nada e não acessa a rede.
// Uso: node scripts/review/check-report.mjs --packet <pasta do pacote> --response <resposta.json> [--repo .] [--json]
// Saída: 0 = resposta válida · 1 = inválida ou pacote adulterado · 2 = uso incorreto. O veredito NUNCA é autorização.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { DISCLAIMER, checkResponse, extractJson } from "./lib/check.mjs";
import { sha256, verifyManifest } from "./lib/manifest.mjs";
import { loadSchema, validate } from "./lib/schema.mjs";

const USAGE = "Uso: node scripts/review/check-report.mjs --packet <pasta do pacote> --response <resposta.json> [--repo .] [--json]";

function report(result, asJson) {
  if (asJson) {
    console.log(JSON.stringify({ ...result, disclaimer: DISCLAIMER }, null, 2));
    return;
  }
  console.log(result.valid ? "RESPOSTA VÁLIDA" : "RESPOSTA INVÁLIDA");
  if (result.verdict) console.log(`  veredito declarado: ${result.verdict} · esperado pelos achados: ${result.expectedVerdict}`);
  for (const e of result.errors) console.log(`  ✖ ${e}`);
  for (const w of result.warnings) console.log(`  ⚠ ${w}`);
  console.log(DISCLAIMER);
}

function main() {
  let args;
  try {
    ({ values: args } = parseArgs({
      options: { packet: { type: "string" }, response: { type: "string" }, repo: { type: "string" }, json: { type: "boolean", default: false }, help: { type: "boolean", default: false } },
      strict: true,
    }));
  } catch (e) {
    console.error(`${e.message}\n${USAGE}`);
    return 2;
  }
  if (args.help) {
    console.log(USAGE);
    return 0;
  }
  if (!args.packet || !args.response) {
    console.error(USAGE);
    return 2;
  }
  const dir = resolve(args.packet);
  const manifest = verifyManifest(dir);
  if (!manifest.ok) {
    report({ valid: false, errors: manifest.errors.map((e) => `pacote: ${e}`), warnings: [] }, args.json);
    return 1;
  }
  const missing = ["packet.json", "diff.patch", "audit.v1.schema.json", "PROMPT.md"].filter((n) => !existsSync(join(dir, n)));
  if (missing.length > 0) {
    report({ valid: false, errors: missing.map((n) => `pacote: artefato ausente: ${n}`), warnings: [] }, args.json);
    return 1;
  }
  let packetBytes;
  let packet;
  let response;
  try {
    packetBytes = readFileSync(join(dir, "packet.json"));
    packet = JSON.parse(packetBytes.toString("utf8"));
  } catch {
    report({ valid: false, errors: ["packet.json ilegível ou não é JSON"], warnings: [] }, args.json);
    return 1;
  }
  const packetErrors = validate(loadSchema(), packet, "#/$defs/packet").map((e) => `packet.json fora do schema em ${e.path}: ${e.message}`);
  if (packetErrors.length > 0) {
    report({ valid: false, errors: packetErrors, warnings: [] }, args.json);
    return 1;
  }
  try {
    response = extractJson(readFileSync(resolve(args.response), "utf8"));
  } catch {
    report({ valid: false, errors: ["resposta não é JSON válido (só JSON puro ou um único bloco ```json, sem texto fora dele)"], warnings: [] }, args.json);
    return 1;
  }
  const result = checkResponse({ packet, packetSha256: sha256(packetBytes), response, repo: args.repo ? resolve(args.repo) : undefined });
  report(result, args.json);
  return result.valid ? 0 : 1;
}

process.exitCode = main();
