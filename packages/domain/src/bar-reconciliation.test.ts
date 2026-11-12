import { describe, expect, it } from "vitest";
import { reconcileBars } from "./bar-reconciliation.js";
import type { PriceBar } from "./price-bars.js";

const at = (time: string) => new Date(`2026-11-10T${time}:00.000-03:00`);
const bar = (time: string, close: string, volume = "100"): PriceBar => ({ start: at(time), open: "13.48", high: "13.52", low: "13.47", close, volume });

describe("reconcileBars — conferência pós-pregão das barras M1 (banco × MT5)", () => {
  it("minuto que falta no banco é buraco; minuto que diverge é corrigido; minuto só do banco é acusado", () => {
    const stored = [bar("10:00", "13.50"), bar("10:01", "13.50"), bar("10:03", "13.49"), bar("10:04", "13.49")];
    const provider = [bar("10:00", "13.50"), bar("10:01", "13.51"), bar("10:02", "13.52", "300"), bar("10:03", "13.49")];

    const result = reconcileBars(stored, provider);

    expect(result.providerBars).toBe(4);
    expect(result.storedBars).toBe(4);
    expect(result.missing).toEqual([at("10:02")]);
    expect(result.changed).toEqual([at("10:01")]);
    expect(result.extra).toEqual([at("10:04")]);
    // Só o que falta ou mudou é regravado, com os valores do MT5.
    expect(result.toWrite).toEqual([bar("10:01", "13.51"), bar("10:02", "13.52", "300")]);
  });

  // Caso real de 10/11/2026: 13:25, 16:12 e 17:19 não existem no MT5 (minutos sem negócio) nem no banco.
  it("minuto sem negócio (ausente nos dois) não é buraco", () => {
    const day = [bar("13:24", "13.40"), bar("13:26", "13.41"), bar("16:11", "13.35"), bar("16:13", "13.36"), bar("17:18", "13.32"), bar("17:20", "13.31")];

    const result = reconcileBars(day, day);

    expect(result).toEqual({ providerBars: 6, storedBars: 6, missing: [], changed: [], extra: [], auctionFolded: [], toWrite: [], corrections: [] });
  });

  it("mesmo preço escrito com casas diferentes (NUMERIC 13.5000 × 13.50) não é divergência; volume diferente é", () => {
    const stored = [{ ...bar("17:54", "13.31"), open: "13.3200", volume: "2100" }];
    const provider = [{ ...bar("17:54", "13.31"), open: "13.32", volume: "966800" }];

    const result = reconcileBars(stored, provider);

    expect(result.changed).toEqual([at("17:54")]);
    expect(result.toWrite).toEqual(provider);
  });

  // Caso real (banco × MT5 em 11/11/2026 08:2x): na noite de 10/11 o MT5 entregava o leilão de fechamento num candle
  // próprio (18:05, como a XP); no dia seguinte o histórico do servidor o soma na barra das 17:54. Mesmo dado, outra forma.
  it("leilão de fechamento que o MT5 passou a somar na última barra do pregão é equivalente: nada a regravar nem a acusar", () => {
    const ohlcv = (time: string, open: string, high: string, low: string, close: string, volume: string): PriceBar => ({ start: at(time), open, high, low, close, volume });
    const stored = [ohlcv("17:53", "13.33", "13.33", "13.32", "13.33", "42600"), ohlcv("17:54", "13.32", "13.33", "13.31", "13.31", "7300"), ohlcv("18:05", "13.31", "13.31", "13.31", "13.31", "964700")];
    const provider = [ohlcv("17:53", "13.33", "13.33", "13.32", "13.33", "42600"), ohlcv("17:54", "13.32", "13.33", "13.31", "13.31", "972000")];

    const result = reconcileBars(stored, provider);

    expect(result).toEqual({ providerBars: 2, storedBars: 3, missing: [], changed: [], extra: [], auctionFolded: [at("18:05")], toWrite: [], corrections: [] });

    // BBDC3F no mesmo dia: leilão às 18:03 baixa a mínima e o fechamento para 13,32.
    const fStored = [ohlcv("17:54", "13.34", "13.34", "13.33", "13.34", "68"), ohlcv("18:03", "13.32", "13.32", "13.32", "13.32", "850")];
    const fProvider = [ohlcv("17:54", "13.34", "13.34", "13.32", "13.32", "918")];
    expect(reconcileBars(fStored, fProvider)).toMatchObject({ changed: [], extra: [], auctionFolded: [at("18:03")], toWrite: [] });
  });

  // Revisão de spec: regravar a 17:54 do MT5 (que já traz o leilão) com o 18:05 ainda no banco contaria o leilão duas vezes.
  it("soma que não fecha não é leilão somado: acusa a última barra e a barra só do banco, mas não regrava a última (volume em dobro)", () => {
    const ohlcv = (time: string, close: string, volume: string): PriceBar => ({ start: at(time), open: "13.32", high: "13.33", low: "13.31", close, volume });
    const stored = [ohlcv("17:53", "13.33", "42600"), ohlcv("17:54", "13.31", "7300"), ohlcv("18:05", "13.31", "964700")];

    for (const last of [ohlcv("17:54", "13.31", "972001"), ohlcv("17:54", "13.30", "972000")]) {
      expect(reconcileBars(stored, [ohlcv("17:53", "13.33", "42600"), ohlcv("17:52", "13.32", "4000"), last])).toEqual({
        providerBars: 3,
        storedBars: 3,
        missing: [at("17:52")],
        changed: [at("17:54")],
        extra: [at("18:05")],
        auctionFolded: [],
        toWrite: [ohlcv("17:52", "13.32", "4000")], // o buraco das 17:52 é regravado; a 17:54 ambígua, não
        corrections: [], // acusada, não regravada ⇒ nenhuma correção (o banco fica como estava)
      });
    }
  });

  it("devolve as listas em ordem cronológica mesmo com a entrada fora de ordem", () => {
    const provider = [bar("10:05", "13.50"), bar("10:02", "13.50"), bar("10:04", "13.50")];

    expect(reconcileBars([], provider).missing).toEqual([at("10:02"), at("10:04"), at("10:05")]);
  });
});

// Missão de consolidação (11/11/2026), P1: o candle divergente é regravado com o valor do MT5 — o valor anterior não
// pode se perder. A conferência devolve antes (banco) e depois (MT5) de cada correção, para o registro da execução.
describe("reconcileBars — correções com antes e depois (rastreabilidade)", () => {
  it("nenhuma divergência ⇒ nenhuma correção", () => {
    const same = [bar("10:00", "13.50"), bar("10:01", "13.51")];
    expect(reconcileBars(same, same).corrections).toEqual([]);
  });

  it("uma divergência ⇒ uma correção com o candle do banco (antes) e o do MT5 (depois)", () => {
    const stored = [bar("10:00", "13.50"), bar("10:01", "13.50", "100")];
    const provider = [bar("10:00", "13.50"), bar("10:01", "13.51", "300")];
    expect(reconcileBars(stored, provider).corrections).toEqual([{ start: at("10:01"), before: bar("10:01", "13.50", "100"), after: bar("10:01", "13.51", "300") }]);
  });

  it("várias divergências ⇒ uma correção por minuto, em ordem; faltantes NÃO são correção (não havia valor anterior)", () => {
    const stored = [bar("10:00", "13.50"), bar("10:02", "13.50"), bar("10:01", "13.50")];
    const provider = [bar("10:02", "13.53"), bar("10:00", "13.49"), bar("10:01", "13.50"), bar("10:03", "13.55")];
    const { corrections, missing } = reconcileBars(stored, provider);
    expect(corrections.map((c) => [c.start, c.before.close, c.after.close])).toEqual([
      [at("10:00"), "13.50", "13.49"],
      [at("10:02"), "13.50", "13.53"],
    ]);
    expect(missing).toEqual([at("10:03")]);
  });
});
