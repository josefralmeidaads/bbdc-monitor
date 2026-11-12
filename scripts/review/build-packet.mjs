#!/usr/bin/env node
// Monta o pacote de auditoria externa FORA do repositório. Não envia nada: o investidor leva PROMPT.md + anexos ao ChatGPT.
// Uso: node scripts/review/build-packet.mjs --input <entrada.json> --base <commit> [--head HEAD] (--slug <nome> | --out <pasta>)
//        [--repo .] [--logs-dir <pasta>] [--denylist <arquivo> | --no-denylist] [--accept-hit <id>]... [--include <caminho>]... [--branch <nome>]
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { gitText } from "./lib/git.mjs";
import { buildPacket, loadHistory, writePacket } from "./lib/packet.mjs";
import { parseDenylist } from "./lib/sanitize.mjs";

const USAGE = "Uso: node scripts/review/build-packet.mjs --input <entrada.json> --base <commit> [--head HEAD] (--slug <nome> | --out <pasta>) [--repo .] [--logs-dir <pasta>] [--denylist <arquivo> | --no-denylist] [--accept-hit <id>]... [--include <caminho>]... [--branch <nome>]";

function saoPauloDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

function main() {
  let args;
  try {
    ({ values: args } = parseArgs({
      options: {
        input: { type: "string" }, base: { type: "string" }, head: { type: "string", default: "HEAD" },
        repo: { type: "string", default: "." }, out: { type: "string" }, slug: { type: "string" }, branch: { type: "string" },
        "logs-dir": { type: "string" }, denylist: { type: "string" }, "no-denylist": { type: "boolean", default: false },
        "accept-hit": { type: "string", multiple: true, default: [] }, include: { type: "string", multiple: true, default: [] },
        help: { type: "boolean", default: false },
      },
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
  if (!args.input || !args.base || (!args.out && !args.slug)) {
    console.error(USAGE);
    return 2;
  }
  if (args.slug && !/^[a-z0-9][a-z0-9-]{0,60}$/.test(args.slug)) {
    console.error("--slug: só minúsculas, números e hífen");
    return 2;
  }
  const repo = resolve(args.repo);
  const reviewsDir = join(repo, "..", "BBDC_REVIEWS");
  const outDir = args.out ? resolve(args.out) : join(reviewsDir, `${saoPauloDate()}-${args.slug}`);
  const denylistFile = args.denylist ?? (existsSync(join(reviewsDir, ".denylist")) ? join(reviewsDir, ".denylist") : null);

  let input;
  try {
    input = JSON.parse(readFileSync(args.input, "utf8"));
  } catch {
    console.error(`Entrada ilegível ou não é JSON: ${args.input}`);
    return 1;
  }
  let denylist = [];
  if (denylistFile) {
    let raw;
    try {
      raw = readFileSync(denylistFile);
    } catch {
      console.error(`Lista local de termos ilegível ou ausente: ${denylistFile}`);
      return 1;
    }
    try {
      denylist = parseDenylist(raw);
    } catch (e) {
      console.error(`PACOTE RECUSADO (fail-closed): ${e.message}. Arquivo: ${denylistFile}`);
      return 1;
    }
  }
  const branch = args.branch ?? gitText(repo, ["rev-parse", "--abbrev-ref", "HEAD"]);
  const result = buildPacket({
    repo, base: args.base, head: args.head, branch: branch === "HEAD" ? "detached" : branch, input,
    logsDir: args["logs-dir"] ? resolve(args["logs-dir"]) : undefined,
    denylist,
    denylistWaived: args["no-denylist"],
    history: loadHistory(reviewsDir),
    acceptHits: args["accept-hit"], include: args.include,
  });
  if (!result.ok) {
    console.error("PACOTE RECUSADO (fail-closed). Nada foi gravado nem enviado.");
    for (const e of result.errors) console.error(`  ✖ ${e}`);
    return 1;
  }
  let info;
  try {
    info = writePacket({ result, outDir, repo });
  } catch (e) {
    console.error(`PACOTE RECUSADO: ${e.message}`);
    return 1;
  }
  const exported = result.packet.diff.files.filter((f) => f.exported).length;
  console.log(`Pacote gravado em ${info.outDir}`);
  console.log(`  packetSha256: ${info.packetSha256}`);
  console.log(`  diff completo: ${result.packet.diff.fullSha256}`);
  console.log(`  arquivos: ${result.packet.diff.files.length} no diff, ${exported} exportados`);
  for (const f of result.packet.diff.files.filter((x) => !x.exported)) console.log(`  · não exportado: ${f.path} — ${f.reason}`);
  if (denylistFile) console.log(`  lista local de termos: ${result.packet.sanitization.denylistTerms} termo(s)`);
  if (result.packet.sanitization.denylistWaived) console.log("  ⚠ lista local DISPENSADA (--no-denylist): registrado no pacote; nomes e nº de conta não foram varridos");
  console.log("Nada foi enviado. Confira com MANIFESTO.sha256 e leve PROMPT.md + packet.json + diff.patch + audit.v1.schema.json ao auditor.");
  return 0;
}

process.exitCode = main();
