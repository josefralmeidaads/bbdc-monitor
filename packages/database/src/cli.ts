import { databaseEnvSchema, loadRootEnvFile, parseEnv, testDatabaseEnvSchema } from "@bbdc/config";
import { createDataSource } from "./data-source.js";
import { describeDatabaseError } from "./errors.js";
import { seedInitialPortfolio } from "./seed.js";

/**
 * Runner de migrations sem ts-node (executado com tsx): `run`, `revert` (desfaz a última), `status` ou `seed`
 * (lançamentos iniciais da carteira, idempotente).
 * Com `--test`, usa TEST_DATABASE_URL (validado: só o banco bbdc_test).
 */
async function main(): Promise<void> {
  const [command = "status", flag] = process.argv.slice(2);
  loadRootEnvFile();
  const url = flag === "--test" ? parseEnv(testDatabaseEnvSchema).TEST_DATABASE_URL : parseEnv(databaseEnvSchema).DATABASE_URL;
  const dataSource = createDataSource({ url });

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
    } else if (command === "status") {
      const pending = await dataSource.showMigrations();
      console.log(pending ? "Há migrations pendentes. Rode `pnpm db:migrate`." : "✔ Banco em dia com as migrations.");
    } else if (command === "seed") {
      const pending = await dataSource.showMigrations();
      if (pending) {
        console.error("✖ Há migrations pendentes. Rode `pnpm db:migrate` antes do seed.");
        process.exitCode = 1;
        return;
      }
      const { inserted, alreadyPresent } = await seedInitialPortfolio(dataSource);
      console.log(`✔ Seed da carteira: ${inserted} lançamento(s) inserido(s), ${alreadyPresent} já existia(m).`);
    } else {
      console.error(`Comando desconhecido: ${command}. Use run | revert | status | seed.`);
      process.exitCode = 2;
    }
  } finally {
    await dataSource.destroy();
  }
}

await main();
