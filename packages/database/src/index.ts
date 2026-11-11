// API pública da infraestrutura de banco. Nada do TypeORM é exportado (ADR-0002).
export { createDatabase, prepareTestDatabase, type CreateDatabaseOptions, type Database, type DatabasePing } from "./database.js";
export type { ActiveSession, NewSession, StoredCredential } from "./auth.js";
export type { SaveBarsInput, SaveSessionDealsInput, StoredBars } from "./bars.js";
export type { JobRunRecord } from "./job-runs.js";
export type { EligibleQuoteOptions, SaveQuoteResult, StoredQuote } from "./portfolio.js";
export type { SeedResult } from "./seed.js";
