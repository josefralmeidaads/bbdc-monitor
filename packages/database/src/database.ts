import type { DataSource } from "typeorm";
import { createDataSource } from "./data-source.js";
import { describeDatabaseError } from "./errors.js";
import { lastHeartbeatAt, recordHeartbeat } from "./job-runs.js";

export type DatabasePing = { status: "up"; latencyMs: number } | { status: "down"; message: string };

/**
 * Fachada opaca do banco: o resto do monorepo nunca vê o TypeORM (ADR-0002).
 * A conexão é aberta sob demanda e reaberta depois de quedas.
 */
export interface Database {
  ping(): Promise<DatabasePing>;
  lastHeartbeatAt(): Promise<Date | null>;
  recordHeartbeat(at?: Date): Promise<void>;
  close(): Promise<void>;
}

export interface CreateDatabaseOptions {
  url: string;
  connectTimeoutMs?: number;
}

class TypeOrmDatabase implements Database {
  constructor(private readonly dataSource: DataSource) {}

  private async connected(): Promise<DataSource> {
    if (!this.dataSource.isInitialized) await this.dataSource.initialize();
    return this.dataSource;
  }

  async ping(): Promise<DatabasePing> {
    const started = performance.now();
    try {
      await (await this.connected()).query("SELECT 1");
      return { status: "up", latencyMs: Math.round(performance.now() - started) };
    } catch (error) {
      return { status: "down", message: describeDatabaseError(error) };
    }
  }

  async lastHeartbeatAt(): Promise<Date | null> {
    return lastHeartbeatAt(await this.connected());
  }

  async recordHeartbeat(at: Date = new Date()): Promise<void> {
    await recordHeartbeat(await this.connected(), at);
  }

  async close(): Promise<void> {
    if (this.dataSource.isInitialized) await this.dataSource.destroy();
  }
}

export function createDatabase({ url, connectTimeoutMs }: CreateDatabaseOptions): Database {
  return new TypeOrmDatabase(createDataSource(connectTimeoutMs === undefined ? { url } : { url, connectTimeoutMs }));
}

const TEST_DATABASE_NAME = /\/bbdc_test(\?|$)/;

/**
 * Só para testes de integração: aplica migrations e esvazia as tabelas.
 * Recusa qualquer banco que não seja o `bbdc_test` (proteção contra apagar dados reais).
 */
export async function prepareTestDatabase(url: string): Promise<Database> {
  if (!TEST_DATABASE_NAME.test(url)) throw new Error("prepareTestDatabase só aceita o banco bbdc_test.");
  const dataSource = createDataSource({ url });
  await dataSource.initialize();
  await dataSource.runMigrations({ transaction: "each" });
  await dataSource.query(`TRUNCATE TABLE "job_runs"`);
  return new TypeOrmDatabase(dataSource);
}
