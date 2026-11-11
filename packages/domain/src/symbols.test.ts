import { describe, expect, it } from "vitest";
import { assetOf, marketOf, percentChange, referenceRolledOver, saoPauloDate } from "./index.js";

describe("marketOf / assetOf — fracionário é o mesmo ativo com “F” (ADR-0006 §4)", () => {
  it.each([
    ["BBDC3", "LOTE_PADRAO", "BBDC3"],
    ["BBDC3F", "FRACIONARIO", "BBDC3"],
  ] as const)("%s ⇒ %s, ativo %s", (symbol, market, asset) => {
    expect(marketOf(symbol)).toBe(market);
    expect(assetOf(symbol)).toBe(asset);
  });
});

describe("saoPauloDate — pregão (AAAA-MM-DD) no relógio de São Paulo (UTC−3 fixo)", () => {
  it.each([
    ["2026-11-10T03:00:00.000Z", "2026-11-10"], // 00:00 de SP
    ["2026-11-10T02:59:59.000Z", "2026-11-09"], // 23:59:59 de SP do dia anterior
    ["2026-11-10T20:55:00.000Z", "2026-11-10"], // 17:55 de SP
  ])("%s ⇒ %s", (iso, expected) => {
    expect(saoPauloDate(new Date(iso))).toBe(expected);
  });
});

describe("percentChange — variação com 2 casas, HALF_UP (cabeçalho como o Home Broker)", () => {
  it.each([
    ["13.42", "13.58", "1.19"], // integração de GET /bars
    ["13.42", "13.55", "0.97"],
    ["13.42", "13.33", "-0.67"], // print do investidor 10/11 12:52
    ["13.42", "13.42", "0.00"],
  ])("de %s para %s ⇒ %s%", (from, to, expected) => {
    expect(percentChange(from, to)).toBe(expected);
  });
});

// Prints do Home Broker de 10/11/2026: às 21:47 ainda "−0,82%" contra 13,42; às 21:51 já "0,00%" contra 13,31 (o fechamento
// do dia virou a referência do pregão seguinte). O app vira às 21:50 de São Paulo (decisão do investidor: igual à corretora).
describe("referenceRolledOver — virada da referência à noite, como a corretora", () => {
  it("antes das 21:50 do dia do pregão ⇒ ainda não virou", () => {
    expect(referenceRolledOver("2026-11-10", new Date("2026-11-10T21:47:00-03:00"))).toBe(false);
    expect(referenceRolledOver("2026-11-10", new Date("2026-11-10T18:10:00-03:00"))).toBe(false);
  });

  it("a partir das 21:50, e nos dias seguintes até o novo pregão ⇒ virou", () => {
    expect(referenceRolledOver("2026-11-10", new Date("2026-11-10T21:50:00-03:00"))).toBe(true);
    expect(referenceRolledOver("2026-11-10", new Date("2026-11-10T21:51:00-03:00"))).toBe(true);
    expect(referenceRolledOver("2026-11-07", new Date("2026-11-09T09:30:00-03:00"))).toBe(true);
  });
});
