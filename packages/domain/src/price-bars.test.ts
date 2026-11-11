import { describe, expect, it } from "vitest";
import { aggregateBars, barBucketStart, estimateTurnover, type PriceBar } from "./price-bars.js";

const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
const m1 = (date: string, time: string, open: string, high: string, low: string, close: string, volume: string): PriceBar => ({
  start: sp(date, time),
  open,
  high,
  low,
  close,
  volume,
});

// Barras M1 reais do BBDC3 no MT5 em 10/11/2026 (leilão de abertura 10:03:58) + 2 sintéticas.
const BARS: PriceBar[] = [
  m1("2026-11-10", "10:03", "13.48", "13.52", "13.48", "13.51", "25800"),
  m1("2026-11-10", "10:04", "13.52", "13.54", "13.52", "13.54", "14900"),
  m1("2026-11-10", "10:05", "13.55", "13.59", "13.55", "13.58", "10100"),
  m1("2026-11-10", "10:06", "13.59", "13.60", "13.58", "13.59", "21000"),
  m1("2026-11-10", "11:00", "13.50", "13.51", "13.47", "13.48", "3000"),
  m1("2026-11-11", "10:00", "13.40", "13.45", "13.39", "13.44", "7000"),
];

describe("aggregateBars — agrega M1 por relógio de São Paulo (ADR-0011)", () => {
  it("1m devolve as próprias barras", () => {
    expect(aggregateBars(BARS, "1m")).toEqual(BARS);
  });

  it("5m: 10:00 junta 10:03–10:04; 10:05 junta 10:05–10:06 (abertura = 1ª, máx, mín, fechamento = última, volume somado)", () => {
    const bars = aggregateBars(BARS, "5m");

    expect(bars.slice(0, 2)).toEqual([
      { start: sp("2026-11-10", "10:00"), open: "13.48", high: "13.54", low: "13.48", close: "13.54", volume: "40700" },
      { start: sp("2026-11-10", "10:05"), open: "13.55", high: "13.60", low: "13.55", close: "13.59", volume: "31100" },
    ]);
    expect(bars).toHaveLength(4);
  });

  it("1h: 10:00 junta 10:03–10:06; 11:00 sozinha", () => {
    expect(aggregateBars(BARS, "1h").slice(0, 2)).toEqual([
      { start: sp("2026-11-10", "10:00"), open: "13.48", high: "13.60", low: "13.48", close: "13.59", volume: "71800" },
      { start: sp("2026-11-10", "11:00"), open: "13.50", high: "13.51", low: "13.47", close: "13.48", volume: "3000" },
    ]);
  });

  it("1D: um candle por pregão, começando à 00:00 de São Paulo", () => {
    expect(aggregateBars(BARS, "1D")).toEqual([
      { start: sp("2026-11-10", "00:00"), open: "13.48", high: "13.60", low: "13.47", close: "13.48", volume: "74800" },
      { start: sp("2026-11-11", "00:00"), open: "13.40", high: "13.45", low: "13.39", close: "13.44", volume: "7000" },
    ]);
  });

  it("compara preço como decimal, nunca como texto (13.6 > 13.59)", () => {
    const bars = [m1("2026-11-10", "10:00", "13.59", "13.59", "13.5", "13.59", "1"), m1("2026-11-10", "10:01", "13.6", "13.6", "13.6", "13.6", "1")];

    expect(aggregateBars(bars, "5m")[0]).toMatchObject({ high: "13.60", low: "13.50" });
  });

  it("lista vazia ⇒ vazia; entrada fora de ordem é ordenada", () => {
    expect(aggregateBars([], "5m")).toEqual([]);
    expect(aggregateBars([BARS[1]!, BARS[0]!], "5m")[0]).toMatchObject({ open: "13.48", close: "13.54" });
  });
});

describe("barBucketStart — início do candle que contém um instante (atualização incremental)", () => {
  it.each([
    ["1m", "12:03:37", "2026-11-10T15:03:00.000Z"],
    ["5m", "12:03:37", "2026-11-10T15:00:00.000Z"],
    ["15m", "12:14:59", "2026-11-10T15:00:00.000Z"],
    ["1h", "12:59:00", "2026-11-10T15:00:00.000Z"],
    ["1D", "12:03:37", "2026-11-10T03:00:00.000Z"],
  ] as const)("%s às %s de São Paulo ⇒ %s", (timeframe, time, expected) => {
    expect(barBucketStart(new Date(`2026-11-10T${time}.000-03:00`), timeframe).toISOString()).toBe(expected);
  });
});

// Volume financeiro do dia (pedido do investidor em 10/11/2026: a corretora mostra "Vol. Negociado 89,51M"). As barras M1
// não trazem o preço de cada negócio, então o valor é ESTIMADO: ações do minuto × fechamento do minuto.
describe("estimateTurnover — volume financeiro estimado pelas barras M1", () => {
  it("soma ações × fechamento de cada minuto, com 2 casas", () => {
    // 200 × 13,50 = 2.700,00; 100 × 13,20 = 1.320,00; 3 × 13,33 = 39,99 ⇒ 4.059,99
    const bars = [m1("2026-11-10", "10:00", "13.40", "13.50", "13.40", "13.50", "200"), m1("2026-11-10", "10:01", "13.50", "13.50", "13.20", "13.20", "100"), m1("2026-11-10", "10:02", "13.20", "13.33", "13.20", "13.33", "3")];
    expect(estimateTurnover(bars)).toBe("4059.99");
  });

  it("sem barras ⇒ 0.00 (nunca inventa)", () => {
    expect(estimateTurnover([])).toBe("0.00");
  });
});
