import { DataSource } from "typeorm";
import { CreateJobRuns1794225600000 } from "./migrations/1794225600000-CreateJobRuns.js";
import { JobRunSchema } from "./schemas/job-run.schema.js";

export interface CreateDataSourceOptions {
  url: string;
  /** Tempo máximo para abrir conexão; mantém o health rápido quando o banco está fora. */
  connectTimeoutMs?: number;
}

/** DataSource único do projeto (ADR-0002): PostgreSQL, sem synchronize, migrations explícitas. */
export function createDataSource({ url, connectTimeoutMs = 2000 }: CreateDataSourceOptions): DataSource {
  return new DataSource({
    type: "postgres",
    url,
    synchronize: false,
    migrationsRun: false,
    logging: ["error"],
    entities: [JobRunSchema],
    migrations: [CreateJobRuns1794225600000],
    migrationsTableName: "typeorm_migrations",
    extra: { connectionTimeoutMillis: connectTimeoutMs, max: 5 },
  });
}
