import { loadRootEnvFile, parseEnv, databaseEnvSchema } from "@bbdc/config";
import { createDataSource } from "./data-source.js";
import { describeDatabaseError } from "./errors.js";

/**
 * Runner de migrations sem ts-node (executado com tsx): `run`, `revert` (desfaz a última) ou `show`.
 * Usa TEST_DATABASE_URL quando chamado com `--test`.
 */
async function main(): Promise<void> {
  const [command = "show", flag] = process.argv.slice(2);
  loadRootEnvFile();
  const urlVar = flag === "--test" ? "TEST_DATABASE_URL" : "DATABASE_URL";
  const env = parseEnv(databaseEnvSchema, { DATABASE_URL: process.env[urlVar] });
  const dataSource = createDataSource({ url: env.DATABASE_URL });

  try {
    await dataSource.initialize();
  } catch (error) {
    console.error(`✖ ${describeDatabaseError(error)}`);
    process.exitCode = 1;
    return;
  }

  try {
    if (command === "run") {
      const applied = await dataSource.runMigrations({ transaction: "each" });
      console.log(applied.length ? `✔ Migrations aplicadas: ${applied.map((m) => m.name).join(", ")}` : "✔ Nenhuma migration pendente.");
    } else if (command === "revert") {
      await dataSource.undoLastMigration({ transaction: "each" });
      console.log("✔ Última migration revertida.");
    } else if (command === "show") {
      const pending = await dataSource.showMigrations();
      console.log(pending ? "Há migrations pendentes. Rode `pnpm db:migrate`." : "✔ Banco em dia com as migrations.");
    } else {
      console.error(`Comando desconhecido: ${command}. Use run | revert | show.`);
      process.exitCode = 2;
    }
  } finally {
    await dataSource.destroy();
  }
}

await main();
