import { SAO_PAULO_OFFSET_MS } from "@bbdc/domain";
import { isAbsolute, relative, resolve, sep } from "node:path";

/** Impressão digital de uma tabela: linhas e md5 do conteúdo ordenado (igual ⇒ restauração fiel). */
export interface TableFingerprint {
  rows: number;
  md5: string;
}

export type Fingerprints = Record<string, TableFingerprint>;

/** `bbdc_dev_2026-11-11_18-35-07.dump` (horário de São Paulo): ordem alfabética = ordem cronológica. */
export function backupFileName(database: string, at: Date): string {
  const local = new Date(at.getTime() + SAO_PAULO_OFFSET_MS).toISOString();
  return `${database}_${local.slice(0, 10)}_${local.slice(11, 19).replaceAll(":", "-")}.dump`;
}

/** Ficha (manifest) que acompanha o dump. */
export function manifestFileName(dumpFileName: string): string {
  return dumpFileName.replace(/\.dump$/, ".json");
}

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Dumps deste banco (`<banco>_<aaaa-mm-dd>_<hh-mm-ss>.dump`) e as sobras `.partial`/`.unverified`; o grupo 1 é o carimbo. */
function patterns(database: string): { dump: RegExp; leftover: RegExp } {
  const stamp = `${escapeRegExp(database)}_(\\d{4}-\\d{2}-\\d{2}_\\d{2}-\\d{2}-\\d{2})\\.dump`;
  return { dump: new RegExp(`^${stamp}$`), leftover: new RegExp(`^${stamp}\\.(?:partial|unverified)$`) };
}

const descending = (a: string, b: string) => (a < b ? 1 : a > b ? -1 : 0);

/**
 * Arquivos a apagar para ficar com as `keep` cópias mais novas deste banco (dump e ficha juntos), mais as sobras
 * (`.partial`, `.unverified`) mais antigas que a cópia boa mais nova. Nunca toca no que não reconhece.
 */
export function filesToPrune(names: readonly string[], database: string, keep: number): string[] {
  const { dump, leftover } = patterns(database);
  const dumps = names.filter((name) => dump.test(name)).sort(descending);
  const newestStamp = dumps[0]?.match(dump)?.[1];
  const leftovers = newestStamp ? names.filter((name) => (name.match(leftover)?.[1] ?? "~") < newestStamp).sort(descending) : [];
  return [...dumps.slice(keep).flatMap((name) => [name, manifestFileName(name)]), ...leftovers];
}

/** Dump mais novo deste banco que tem ficha, ou `null`. */
export function latestBackupName(names: readonly string[], database: string): string | null {
  const { dump } = patterns(database);
  return names.filter((name) => dump.test(name) && names.includes(manifestFileName(name))).sort(descending)[0] ?? null;
}

const plural = (n: number) => `${n} ${n === 1 ? "linha" : "linhas"}`;

/** Diferenças entre o backup e a restauração, em pt-BR e em ordem alfabética de tabela. Vazio ⇒ restauração fiel. */
export function diffFingerprints(backup: Fingerprints, restored: Fingerprints): string[] {
  const tables = [...new Set([...Object.keys(backup), ...Object.keys(restored)])].sort();
  const problems: string[] = [];
  for (const table of tables) {
    const expected = backup[table];
    const actual = restored[table];
    if (!expected) problems.push(`${table}: não existe no backup (${plural(actual!.rows)} restauradas)`);
    else if (!actual) problems.push(`${table}: falta na restauração (${plural(expected.rows)} no backup)`);
    else if (expected.rows !== actual.rows) problems.push(`${table}: ${expected.rows} linhas no backup, ${actual.rows} restauradas`);
    else if (expected.md5 !== actual.md5) problems.push(`${table}: mesmas ${plural(expected.rows)}, conteúdo diferente`);
  }
  return problems;
}

/**
 * Pasta dos backups (decisão do investidor em 11/11/2026: fora do repositório, para nenhum `git add`/`git clean`
 * alcançar o dump, que contém a carteira). Sem configuração: `../BBDC_BACKUPS`, irmã do repositório.
 * A mensagem de erro não repete o caminho (pasta pessoal = PII no log/`job_runs`, spec 080).
 */
export function resolveBackupDir(configured: string | undefined, repoRoot: string): string {
  const dir = resolve(repoRoot, configured ?? "../BBDC_BACKUPS");
  const fromRoot = relative(repoRoot, dir);
  const outside = fromRoot === ".." || fromRoot.startsWith(`..${sep}`) || isAbsolute(fromRoot);
  if (!outside) throw new Error("BACKUP_DIR precisa ficar fora do repositório (o dump contém a carteira); ajuste o .env");
  return dir;
}
