import { describe, expect, it } from "vitest";
import { alignCandles, type CandleObservation } from "./candle-alignment.js";
import type { PriceBar } from "./price-bars.js";

// Comparador da auditoria temporal (11/11/2026). Valores reais: MT5 BBDC3 M1 lido da ponte e o cabeçalho da XP lido
// quadro a quadro na gravação de 14:20–14:26 (cursor parado sobre cada candle).
const mt5 = (hhmm: string, o: string, h: string, l: string, c: string, v: string): PriceBar => ({
  start: new Date(`2026-11-11T${hhmm}:00.000-03:00`),
  open: o,
  high: h,
  low: l,
  close: c,
  volume: v,
});
const MT5_BBDC3 = [
  mt5("13:41", "13.38", "13.39", "13.37", "13.39", "11500"),
  mt5("13:42", "13.39", "13.39", "13.37", "13.38", "6100"),
  mt5("13:43", "13.39", "13.39", "13.38", "13.38", "12800"),
  mt5("13:44", "13.39", "13.39", "13.38", "13.38", "1500"),
  mt5("13:45", "13.39", "13.40", "13.38", "13.39", "7400"),
  mt5("13:46", "13.40", "13.40", "13.39", "13.39", "13000"),
  mt5("13:47", "13.40", "13.40", "13.39", "13.40", "3600"),
  mt5("13:51", "13.40", "13.40", "13.39", "13.40", "2300"),
  mt5("13:52", "13.40", "13.40", "13.39", "13.40", "4900"),
  mt5("13:53", "13.40", "13.40", "13.38", "13.39", "25500"),
  mt5("13:54", "13.38", "13.39", "13.38", "13.38", "3400"),
];
const xp = (label: string, open: string, high: string, low: string, close: string, volume: string): CandleObservation => ({ label, open, high, low, close, volume });
// O “Vol” do cabeçalho da XP no BBDC3 acompanha o total de negócios do dia (4,31K → 4,54K), não o volume do candle.
const XP_BBDC3 = [
  xp("13:42", "13.39", "13.39", "13.37", "13.38", "4310"),
  xp("13:43", "13.39", "13.39", "13.38", "13.38", "4340"),
  xp("13:45", "13.39", "13.40", "13.38", "13.39", "4380"),
  xp("13:46", "13.40", "13.40", "13.39", "13.39", "4400"),
  xp("13:51", "13.40", "13.40", "13.39", "13.40", "4480"),
  xp("13:53", "13.40", "13.40", "13.38", "13.39", "4540"),
];

describe("alignCandles — o mesmo intervalo em duas fontes, pelo OHLC (nunca pelo texto do horário)", () => {
  it("XP × MT5 reais: deslocamento 0 é o único que casa todos ⇒ MESMO_INTERVALO", () => {
    const result = alignCandles(MT5_BBDC3, XP_BBDC3);
    expect(result.verdict).toBe("MESMO_INTERVALO");
    expect(result.shiftMinutes).toBe(0);
    expect(result.byShift.find((s) => s.shiftMinutes === 0)).toMatchObject({ compared: 6, matched: 6 });
    expect(result.byShift.find((s) => s.shiftMinutes === -1)!.matched).toBeLessThan(6);
    expect(result.byShift.find((s) => s.shiftMinutes === 1)!.matched).toBeLessThan(6);
  });

  it("volume é conferido à parte e nunca decide o alinhamento (o Vol da XP no BBDC3 não é o do candle)", () => {
    const result = alignCandles(MT5_BBDC3, XP_BBDC3);
    expect(result.volumeMismatches).toEqual(["13:42", "13:43", "13:45", "13:46", "13:51", "13:53"]);
  });

  it("fonte que rotula pelo FIM do minuto ⇒ DESLOCADO +1 (o “13:43” dela é o candle 13:42)", () => {
    const byEnd = XP_BBDC3.map((o) => ({ ...o, label: `${o.label.slice(0, 3)}${String(Number(o.label.slice(3)) + 1).padStart(2, "0")}` }));
    const result = alignCandles(MT5_BBDC3, byEnd);
    expect(result.verdict).toBe("DESLOCADO");
    expect(result.shiftMinutes).toBe(-1);
  });

  it("candles iguais entre si não provam nada ⇒ AMBIGUO (não força conclusão)", () => {
    const flat = ["13:00", "13:01", "13:02", "13:03"].map((l) => mt5(l, "13.40", "13.40", "13.40", "13.40", "100"));
    const result = alignCandles(flat, [xp("13:01", "13.40", "13.40", "13.40", "13.40", "100")]);
    expect(result.verdict).toBe("AMBIGUO");
    expect(result.shiftMinutes).toBeNull();
  });

  it("nenhum deslocamento casa ⇒ SEM_CORRESPONDENCIA (feed, ativo ou tempo gráfico diferente)", () => {
    const result = alignCandles(MT5_BBDC3, [xp("13:46", "12.00", "12.10", "11.90", "12.05", "1")]);
    expect(result.verdict).toBe("SEM_CORRESPONDENCIA");
    expect(result.shiftMinutes).toBeNull();
  });

  it("sem observações ⇒ SEM_DADOS", () => {
    expect(alignCandles(MT5_BBDC3, []).verdict).toBe("SEM_DADOS");
  });
});
