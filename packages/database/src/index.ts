// API pública da infraestrutura de banco. Nada do TypeORM é exportado (ADR-0002).
export { createDatabase, prepareTestDatabase, type CreateDatabaseOptions, type Database, type DatabasePing } from "./database.js";
export type { SaveQuoteResult, StoredQuote } from "./portfolio.js";
export type { SeedResult } from "./seed.js";
