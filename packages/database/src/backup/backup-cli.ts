import { backupEnvSchema, findRepoRoot, loadRootEnvFile, parseEnv } from "@bbdc/config";
import { B3_CALENDAR, POST_SESSION_SETTLE_MS, settledSessions } from "@bbdc/domain";
import { resolve } from "node:path";
import { createDatabase } from "../database.js";
import { DATABASE_BACKUP_JOB } from "../job-runs.js";
import { createBackup, databaseOf, DEFAULT_SCRATCH_DATABASE, latestBackup, restoreBackup } from "./backup.js";
import { resolveBackupDir } from "./backup-files.js";

/**
 * `pnpm db:backup` — dump conferido por restauração num banco limpo + ficha + rotação (ticket 29).
 * `pnpm db:restore [arquivo]` — restaura no banco descartável `bbdc_restore` e confere com a ficha (padrão: o mais novo).
 * `pnpm db:restore <arquivo> --to-dev` — restaura no banco do `DATABASE_URL` **só se estiver vazio** (volume perdido).
 */
async function main(): Promise<void> {
  loadRootEnvFile();
  const env = parseEnv(backupEnvSchema);
  const root = findRepoRoot();
  if (!root) throw new Error("raiz do repositório não encontrada (pnpm-workspace.yaml)");
  const dir = resolveBackupDir(env.BACKUP_DIR, root);
  const target = { url: env.DATABASE_URL, container: env.POSTGRES_CONTAINER };
  const [command, ...rest] = process.argv.slice(2);

  if (command === "backup") {
    const now = new Date();
    const result = await createBackup({ ...target, dir, keep: env.BACKUP_KEEP, now });
    const rows = Object.values(result.manifest.tables).reduce((sum, t) => sum + t.rows, 0);
    console.log(`✔ Backup conferido por restauração em banco limpo: ${result.file}`);
    console.log(`  ${Object.keys(result.manifest.tables).length} tabelas, ${rows} linhas, ${(result.manifest.sizeBytes / 1024).toFixed(1)} KB, sha256 ${result.manifest.sha256.slice(0, 16)}…`);
    console.log(`  Rotação: mantém ${env.BACKUP_KEEP} cópias${result.pruned.length ? `; apagados: ${result.pruned.join(", ")}` : ""}.`);
    const database = createDatabase({ url: env.DATABASE_URL });
    try {
      await database.recordJobRun(DATABASE_BACKUP_JOB, {
        status: "succeeded",
        startedAt: now,
        finishedAt: new Date(),
        error: null,
        // Só vale pelo pregão já assentado (fechamento + 30 min): um backup manual às 18:10 não dispensa o do worker,
        // que sai depois do leilão e da conferência das barras.
        details: { sessionDate: settledSessions(now, B3_CALENDAR, { settleMs: POST_SESSION_SETTLE_MS, after: null, limit: 1 })[0]?.date ?? null, trigger: "manual", file: result.manifest.file, sizeBytes: result.manifest.sizeBytes },
      });
    } finally {
      await database.close();
    }
    return;
  }

  if (command === "restore") {
    const toDev = rest.includes("--to-dev");
    const named = rest.find((arg) => !arg.startsWith("--"));
    const database = databaseOf(env.DATABASE_URL);
    const file = named ? resolve(named) : await latestBackup(dir, database);
    if (!file) throw new Error(`nenhum backup de ${database} em ${dir}; rode pnpm db:backup`);
    const result = await restoreBackup({ ...target, file, into: toDev ? { kind: "empty-target" } : { kind: "scratch" }, keepScratch: true });
    const rows = Object.values(result.tables).reduce((sum, t) => sum + t.rows, 0);
    if (result.problems.length > 0) {
      console.error(`✖ Restaurado em ${result.database}, mas difere da ficha:\n  - ${result.problems.join("\n  - ")}`);
      process.exitCode = 1;
      return;
    }
    console.log(`✔ ${file} restaurado em ${result.database}: ${Object.keys(result.tables).length} tabelas, ${rows} linhas, todas iguais à ficha.`);
    if (!toDev) console.log(`  ${DEFAULT_SCRATCH_DATABASE} é descartável (fica para inspeção até a próxima pnpm db:restore); os dados do app não foram tocados.`);
    else console.log("  Agora rode pnpm db:migrate (aplica migrations mais novas que o backup, se houver).");
    return;
  }

  console.error("Uso: pnpm db:backup | pnpm db:restore [arquivo] [--to-dev]");
  process.exitCode = 2;
}

main().catch((error: unknown) => {
  console.error(`✖ ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
