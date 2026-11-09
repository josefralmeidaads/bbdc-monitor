import { databaseEnvSchema, loadRootEnvFile, parseEnv } from "@bbdc/config";
import { createDatabase } from "@bbdc/database";
import { FakeProvider, fakeQuote } from "@bbdc/testing";

/**
 * Só desenvolvimento: coleta uma cotação do FakeProvider (BBDC3, lote padrão) e a grava no banco local,
 * com horário do negócio = agora. A UI a mostra com o selo “Fonte de teste”.
 * Uso: `pnpm quote:fake 13.28`. A coleta real (brapi) chega no ticket 09.
 */
const price = process.argv[2] ?? "13.28";
if (!/^\d+\.\d{2}$/.test(price) || /^0+\.00$/.test(price)) {
  console.error(`✖ Preço inválido: "${price}". Use ponto e duas casas, ex.: pnpm quote:fake 13.28`);
  process.exit(2);
}

loadRootEnvFile();
const database = createDatabase({ url: parseEnv(databaseEnvSchema).DATABASE_URL });
try {
  const now = new Date();
  const result = await new FakeProvider({ quotes: [fakeQuote({ price, marketTimestamp: now, receivedAt: now })] }).getQuotes(["BBDC3"]);
  if (!result.ok) throw new Error(result.error.code);
  for (const quote of result.quotes) {
    const saved = await database.saveQuoteSnapshot(quote);
    console.log(`✔ Cotação de teste BBDC3 R$ ${price} gravada (${saved.inserted ? "nova" : "já existia"}).`);
  }
} finally {
  await database.close();
}
