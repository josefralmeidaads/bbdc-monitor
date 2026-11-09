import { databaseEnvSchema, loadRootEnvFile, parseEnv } from "@bbdc/config";
import { createDatabase } from "@bbdc/database";
import { parseManualQuote, type ManualQuoteError } from "@bbdc/domain";

/**
 * Cotação manual de BBDC3 digitada pelo investidor (ADR-0005; fonte MANUAL, selo “Manual”).
 * Uso: pnpm quote:manual 13,42 "09/11/2026 16:39"   (horário de São Paulo, obrigatório)
 * Nada é lido da XP: o investidor observa e digita.
 */
const MESSAGES: Record<ManualQuoteError, string> = {
  INVALID_PRICE: "Preço inválido. Use duas casas, ex.: 13,42",
  INVALID_TIMESTAMP: 'Horário inválido. Use dd/MM/aaaa HH:mm entre aspas, ex.: "09/11/2026 16:39"',
  FUTURE_TIMESTAMP: "Horário no futuro (mais de 60 s à frente do relógio). Confira o horário informado.",
};

const [price = "", observedAt = ""] = process.argv.slice(2);
const parsed = parseManualQuote({ price, observedAt }, new Date());
if (!parsed.ok) {
  console.error(`✖ ${MESSAGES[parsed.error]}`);
  process.exit(2);
}

loadRootEnvFile();
const database = createDatabase({ url: parseEnv(databaseEnvSchema).DATABASE_URL });
try {
  const saved = await database.saveQuoteSnapshot(parsed.quote);
  console.log(`✔ Cotação manual BBDC3 R$ ${parsed.quote.price} de ${observedAt} gravada (${saved.inserted ? "nova" : "já existia"}).`);
} finally {
  await database.close();
}
