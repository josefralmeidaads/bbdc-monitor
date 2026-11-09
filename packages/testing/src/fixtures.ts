import { readFileSync } from "node:fs";

/**
 * Respostas reais da brapi gravadas no smoke de 09/11/2026 17:06 (São Paulo), `GET /api/v2/stocks/quote`.
 * Sem token, cookie nem dado pessoal: o token só existe no header da requisição.
 */
export const BRAPI_FIXTURES = {
  bbdc3: "v2-quote-bbdc3-2026-11-09T2006Z.json",
  bbdc3f: "v2-quote-bbdc3f-2026-11-09T2006Z.json",
} as const;

/** Lê o payload gravado como texto (o adapter recebe o corpo cru, como viria da rede). */
export function readBrapiFixture(name: keyof typeof BRAPI_FIXTURES): string {
  return readFileSync(new URL(`../fixtures/brapi/${BRAPI_FIXTURES[name]}`, import.meta.url), "utf8");
}
