import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import type { DataSource, QueryRunner } from "typeorm";
import { createDataSource } from "../data-source.js";
import { backupFileName, diffFingerprints, filesToPrune, latestBackupName, manifestFileName, type Fingerprints } from "./backup-files.js";

/**
 * Backup local do PostgreSQL (ticket 29, bloco 0). O `pg_dump`/`pg_restore` rodam **dentro** do contêiner
 * (`docker exec`, socket local): nenhuma senha passa pela linha de comando nem vai para o log.
 */
export interface BackupTarget {
  /** URL do banco a copiar (ex.: `DATABASE_URL`); só usuário e nome do banco são usados no contêiner. */
  url: string;
  container: string;
}

export interface BackupOptions extends BackupTarget {
  dir: string;
  keep: number;
  now?: Date;
  /** Banco descartável da conferência (padrão `bbdc_restore_check`; o `bbdc_restore` fica para o `pnpm db:restore`). */
  scratchDatabase?: string;
}

export interface BackupManifest {
  format: 1;
  database: string;
  file: string;
  createdAt: string;
  sizeBytes: number;
  sha256: string;
  /** Linhas e md5 de cada tabela no mesmo snapshot do dump. */
  tables: Fingerprints;
  /** Restauração de conferência num banco limpo: todas as tabelas iguais. */
  verifiedAt: string;
}

export interface BackupResult {
  /** Caminho absoluto do dump. */
  file: string;
  manifest: BackupManifest;
  /** Arquivos antigos apagados pela rotação. */
  pruned: string[];
}

export type RestoreInto = { kind: "scratch"; database?: string } | { kind: "empty-target" };

export interface RestoreOptions extends BackupTarget {
  file: string;
  into: RestoreInto;
  /** Deixa o banco descartável para inspeção (padrão: apaga depois de conferir). */
  keepScratch?: boolean;
}

export interface RestoreResult {
  database: string;
  tables: Fingerprints;
  /** Diferenças contra a ficha; vazio ⇒ restauração fiel. */
  problems: string[];
}

/** Banco descartável do `pnpm db:restore` (fica para inspeção até a próxima restauração manual). */
export const DEFAULT_SCRATCH_DATABASE = "bbdc_restore";
/** Banco descartável da conferência de cada backup (recriado e apagado a cada backup). */
export const VERIFY_SCRATCH_DATABASE = "bbdc_restore_check";
const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;
const SCRATCH_NAME = /^bbdc_restore[a-z0-9_]*$/;
const STDERR_LIMIT = 4_000;

/** Nome do banco da URL (ex.: `bbdc_dev`). */
export function databaseOf(url: string): string {
  return identity(url).database;
}

function identity(url: string): { user: string; database: string } {
  const parsed = new URL(url);
  const user = decodeURIComponent(parsed.username);
  const database = decodeURIComponent(parsed.pathname.slice(1));
  if (!IDENTIFIER.test(user) || !IDENTIFIER.test(database)) throw new Error("usuário e banco da URL precisam ser identificadores simples (a-z, 0-9, _)");
  return { user, database };
}

function withDatabase(url: string, database: string): string {
  const parsed = new URL(url);
  parsed.pathname = `/${database}`;
  return parsed.toString();
}

function assertScratch(database: string): void {
  if (!SCRATCH_NAME.test(database)) throw new Error(`banco descartável precisa começar com ${DEFAULT_SCRATCH_DATABASE} (recebido: ${database})`);
}

/** `docker exec -i <contêiner> <args>`; stdin/stdout opcionais (binário), stderr guardado para a mensagem de erro. */
async function dockerExec(container: string, args: readonly string[], io: { input?: string; output?: string } = {}): Promise<string> {
  const child = spawn("docker", ["exec", "-i", container, ...args], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  let stderr = "";
  let stdout = "";
  child.stderr.setEncoding("utf8").on("data", (chunk: string) => {
    if (stderr.length < STDERR_LIMIT) stderr += chunk;
  });
  const exited = new Promise<number>((resolve, reject) => {
    child.once("error", reject);
    child.once("close", (code) => resolve(code ?? 1));
  });
  const streams: Array<Promise<void>> = [];
  if (io.input) streams.push(pipeline(createReadStream(io.input), child.stdin));
  else child.stdin.end();
  if (io.output) streams.push(pipeline(child.stdout, createWriteStream(io.output)));
  else child.stdout.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
  let code: number;
  try {
    [code] = await Promise.all([exited, ...streams]);
  } catch (error) {
    child.kill(); // ex.: disco cheio no arquivo de saída: não deixa o pg_dump rodando sozinho
    throw error;
  }
  if (code !== 0) throw new Error(`${args[0]} no contêiner ${container} falhou (código ${code}): ${stderr.trim() || "sem mensagem"}`);
  return stdout;
}

const quoteIdent = (name: string) => `"${name.replaceAll('"', '""')}"`;

/** Linhas e md5 do conteúdo ordenado de cada tabela do schema `public` (a mesma conta no backup e na restauração). */
async function fingerprints(runner: QueryRunner | DataSource): Promise<Fingerprints> {
  const tables = (await runner.query(
    `SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name`,
  )) as Array<{ name: string }>;
  const result: Fingerprints = {};
  for (const { name } of tables) {
    const [row] = (await runner.query(
      `SELECT count(*)::int AS rows, md5(coalesce(string_agg(t::text, E'\\n' ORDER BY t::text), '')) AS md5 FROM public.${quoteIdent(name)} t`,
    )) as Array<{ rows: number; md5: string }>;
    result[name] = { rows: row!.rows, md5: row!.md5 };
  }
  return result;
}

async function withDataSource<T>(url: string, work: (dataSource: DataSource) => Promise<T>): Promise<T> {
  const dataSource = createDataSource({ url, connectTimeoutMs: 5_000 });
  await dataSource.initialize();
  try {
    return await work(dataSource);
  } finally {
    await dataSource.destroy();
  }
}

async function sha256Of(file: string): Promise<string> {
  const hash = createHash("sha256");
  await pipeline(createReadStream(file), hash);
  return hash.digest("hex");
}

/** Apaga o banco descartável (se existir). Só aceita nomes `bbdc_restore*`. */
export async function dropScratchDatabase({ url, container, database }: BackupTarget & { database: string }): Promise<void> {
  assertScratch(database);
  const { user } = identity(url);
  await dockerExec(container, ["psql", "-U", user, "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-qc", `DROP DATABASE IF EXISTS ${quoteIdent(database)} WITH (FORCE)`]);
}

async function pgRestore(container: string, user: string, database: string, file: string): Promise<void> {
  await dockerExec(container, ["pg_restore", "-U", user, "-d", database, "--no-owner", "--no-privileges", "--exit-on-error"], { input: file });
}

/** Recria vazio o banco descartável (só nomes `bbdc_restore*`). */
export async function recreateScratchDatabase(target: BackupTarget & { database: string }): Promise<void> {
  const { user } = identity(target.url);
  await dropScratchDatabase(target);
  await dockerExec(target.container, ["psql", "-U", user, "-d", "postgres", "-v", "ON_ERROR_STOP=1", "-qc", `CREATE DATABASE ${quoteIdent(target.database)} OWNER ${quoteIdent(user)}`]);
}

/** Restaura num banco descartável recriado do zero e devolve as impressões digitais dele. */
async function restoreIntoScratch(target: BackupTarget, file: string, scratch: string): Promise<Fingerprints> {
  const { user } = identity(target.url);
  await recreateScratchDatabase({ ...target, database: scratch });
  await pgRestore(target.container, user, scratch, file);
  return withDataSource(withDatabase(target.url, scratch), fingerprints);
}

/**
 * `pg_dump` num snapshot consistente (o mesmo das contagens da ficha), conferido por restauração num banco limpo;
 * só então grava a ficha e aplica a rotação. Se a conferência falhar, o dump fica como `.unverified` e nada é apagado.
 */
export async function createBackup({ url, container, dir, keep, now = new Date(), scratchDatabase = VERIFY_SCRATCH_DATABASE }: BackupOptions): Promise<BackupResult> {
  const { user, database } = identity(url);
  await mkdir(dir, { recursive: true });
  const fileName = backupFileName(database, now);
  const file = join(dir, fileName);
  const partial = `${file}.partial`;

  const tables = await withDataSource(url, async (dataSource) => {
    const runner = dataSource.createQueryRunner();
    await runner.connect();
    try {
      await runner.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
      const [exported] = (await runner.query("SELECT pg_export_snapshot() AS snapshot")) as Array<{ snapshot: string }>;
      const snapshot = exported!.snapshot;
      const counted = await fingerprints(runner);
      await dockerExec(container, ["pg_dump", "-U", user, "-d", database, "--format=custom", `--snapshot=${snapshot}`], { output: partial });
      await runner.query("COMMIT");
      return counted;
    } catch (error) {
      await runner.query("ROLLBACK").catch(() => undefined);
      await rm(partial, { force: true });
      throw error;
    } finally {
      await runner.release();
    }
  });
  await rename(partial, file);

  let problems: string[];
  try {
    problems = diffFingerprints(tables, await restoreIntoScratch({ url, container }, file, scratchDatabase));
  } catch (error) {
    await rename(file, `${file}.unverified`);
    throw error;
  } finally {
    await dropScratchDatabase({ url, container, database: scratchDatabase }).catch(() => undefined);
  }
  if (problems.length > 0) {
    await rename(file, `${file}.unverified`);
    throw new Error(`backup não confere com a restauração: ${problems.join("; ")}`);
  }

  const manifest: BackupManifest = {
    format: 1,
    database,
    file: fileName,
    createdAt: now.toISOString(),
    sizeBytes: (await stat(file)).size,
    sha256: await sha256Of(file),
    tables,
    verifiedAt: new Date().toISOString(),
  };
  await writeFile(join(dir, manifestFileName(fileName)), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  const pruned = filesToPrune(await readdir(dir), database, keep);
  for (const name of pruned) await rm(join(dir, name), { force: true });
  return { file, manifest, pruned };
}

/** Dump mais novo deste banco na pasta (com ficha), ou `null`. */
export async function latestBackup(dir: string, database: string): Promise<string | null> {
  const newest = latestBackupName(await readdir(dir).catch(() => [] as string[]), database);
  return newest ? join(dir, newest) : null;
}

async function readManifest(file: string): Promise<BackupManifest> {
  const path = join(dirname(file), manifestFileName(basename(file)));
  const manifest = JSON.parse(await readFile(path, "utf8")) as BackupManifest;
  if (manifest.format !== 1 || !manifest.tables || typeof manifest.sha256 !== "string") throw new Error(`ficha inválida: ${path}`);
  return manifest;
}

/**
 * Restaura um dump e confere contra a ficha. `scratch`: banco descartável recriado do zero (padrão; nunca toca nos
 * dados). `empty-target`: o banco da URL, **só se não tiver nenhuma tabela** (volume perdido, antes do `db:migrate`).
 */
export async function restoreBackup({ url, container, file, into, keepScratch = false }: RestoreOptions): Promise<RestoreResult> {
  const manifest = await readManifest(file);
  const sha256 = await sha256Of(file);
  if (sha256 !== manifest.sha256) throw new Error(`arquivo alterado ou corrompido: sha256 não confere com a ficha (${basename(file)})`);

  if (into.kind === "scratch") {
    const database = into.database ?? DEFAULT_SCRATCH_DATABASE;
    const tables = await restoreIntoScratch({ url, container }, file, database);
    if (!keepScratch) await dropScratchDatabase({ url, container, database });
    return { database, tables, problems: diffFingerprints(manifest.tables, tables) };
  }

  const { user, database } = identity(url);
  const existing = await withDataSource(url, async (dataSource) => {
    const [row] = await dataSource.query<Array<{ n: number }>>(`SELECT count(*)::int AS n FROM information_schema.tables WHERE table_schema = 'public'`);
    return row!.n;
  });
  if (existing > 0) {
    throw new Error(`o banco ${database} não está vazio (${existing} tabelas): a restauração no banco principal só entra num banco recém-criado (antes do db:migrate). Nada foi alterado.`);
  }
  await pgRestore(container, user, database, file);
  const tables = await withDataSource(url, fingerprints);
  return { database, tables, problems: diffFingerprints(manifest.tables, tables) };
}
