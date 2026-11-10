import { describe, expect, it } from "vitest";
import { assetOf, marketOf, percentChange, saoPauloDate } from "./index.js";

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
