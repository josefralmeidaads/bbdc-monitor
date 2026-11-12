import { describe, expect, it } from "vitest";
import { B3_CALENDAR } from "./b3-calendar.js";
import { inspectBars, type BarIssue } from "./market-data-quality.js";
import type { PriceBar } from "./price-bars.js";

// Qualidade dos dados de mercado (missão Trust & XP Parity, 11/11/2026): o inspetor só LÊ e relata; nunca corrige valores.
const at = (sp: string) => new Date(`${sp}-03:00`);
const bar = (sp: string, o: string, h: string, l: string, c: string, v = "100"): PriceBar => ({ start: at(sp), open: o, high: h, low: l, close: c, volume: v });
const codes = (issues: readonly BarIssue[]) => issues.map((i) => `${i.code}@${i.at}`);
const ok = (sp: string, v = "100") => bar(sp, "13.40", "13.41", "13.39", "13.40", v);

describe("inspectBars — estrutura e valores (nada é corrigido, só relatado)", () => {
  const base = { market: "LOTE_PADRAO" as const, calendar: B3_CALENDAR };

  it("série limpa ⇒ nenhum problema", () => {
    expect(inspectBars([ok("2026-11-11T13:32:00"), ok("2026-11-11T13:33:00")], base).issues).toEqual([]);
  });

  it("mesmo início duas vezes ⇒ DUPLICADO", () => {
    expect(codes(inspectBars([ok("2026-11-11T13:32:00"), ok("2026-11-11T13:32:00")], base).issues)).toEqual(["DUPLICADO@2026-11-11 13:32"]);
  });

  it("início anterior ao do candle anterior ⇒ FORA_DE_ORDEM", () => {
    expect(codes(inspectBars([ok("2026-11-11T13:33:00"), ok("2026-11-11T13:32:00")], base).issues)).toEqual(["FORA_DE_ORDEM@2026-11-11 13:32"]);
  });

  it("início fora do minuto cheio (sintoma de segundos × milissegundos ou fuso errado) ⇒ INICIO_DESALINHADO", () => {
    expect(codes(inspectBars([ok("2026-11-11T13:32:30")], base).issues)).toEqual(["INICIO_DESALINHADO@2026-11-11 13:32"]);
  });

  it("preço zero ou negativo ⇒ PRECO_INVALIDO", () => {
    expect(codes(inspectBars([bar("2026-11-11T13:32:00", "0.00", "13.41", "13.39", "13.40")], base).issues)).toContain("PRECO_INVALIDO@2026-11-11 13:32");
  });

  it("máxima abaixo do fechamento ou mínima acima da abertura ⇒ OHLC_INCOERENTE", () => {
    expect(codes(inspectBars([bar("2026-11-11T13:32:00", "13.40", "13.39", "13.38", "13.40")], base).issues)).toEqual(["OHLC_INCOERENTE@2026-11-11 13:32"]);
    expect(codes(inspectBars([bar("2026-11-11T13:33:00", "13.38", "13.41", "13.39", "13.40")], base).issues)).toEqual(["OHLC_INCOERENTE@2026-11-11 13:33"]);
  });

  it("volume negativo ou fracionado (ações são inteiras) ⇒ VOLUME_INVALIDO", () => {
    expect(codes(inspectBars([ok("2026-11-11T13:32:00", "-100")], base).issues)).toEqual(["VOLUME_INVALIDO@2026-11-11 13:32"]);
    expect(codes(inspectBars([ok("2026-11-11T13:33:00", "12.5")], base).issues)).toEqual(["VOLUME_INVALIDO@2026-11-11 13:33"]);
  });

  it("lote padrão negocia de 100 em 100 (3.060 candles reais, 0 exceções) ⇒ volume quebrado = VOLUME_FORA_DO_LOTE; fracionário pode", () => {
    expect(codes(inspectBars([ok("2026-11-11T13:32:00", "150")], base).issues)).toEqual(["VOLUME_FORA_DO_LOTE@2026-11-11 13:32"]);
    expect(inspectBars([ok("2026-11-11T13:32:00", "37")], { ...base, market: "FRACIONARIO" }).issues).toEqual([]);
  });

  it("nunca altera a série recebida", () => {
    const series = [ok("2026-11-11T13:33:00"), ok("2026-11-11T13:32:00")];
    const copy = series.map((b) => ({ ...b, start: new Date(b.start.getTime()) }));
    inspectBars(series, base);
    expect(series).toEqual(copy);
  });
});

describe("inspectBars — pregão, liquidez e último negócio (calendário B3, sem presumir 24 h)", () => {
  const base = { market: "LOTE_PADRAO" as const, calendar: B3_CALENDAR };

  it("candle em sábado ou feriado (20/11 Consciência Negra) ⇒ DIA_SEM_PREGAO", () => {
    expect(codes(inspectBars([ok("2026-11-14T13:32:00")], base).issues)).toEqual(["DIA_SEM_PREGAO@2026-11-14 13:32"]);
    expect(codes(inspectBars([ok("2026-11-20T13:32:00")], base).issues)).toEqual(["DIA_SEM_PREGAO@2026-11-20 13:32"]);
  });

  it("candle antes das 10:00 ou depois do call (18:00) ⇒ FORA_DO_PREGAO; 10:00 e 17:54 (leilão somado) são do pregão", () => {
    const series = [ok("2026-11-11T09:50:00"), ok("2026-11-11T10:00:00"), ok("2026-11-11T17:54:00"), ok("2026-11-11T18:05:00")];
    expect(codes(inspectBars(series, base).issues)).toEqual(["FORA_DO_PREGAO@2026-11-11 09:50", "FORA_DO_PREGAO@2026-11-11 18:05"]);
  });

  it("ano sem calendário cadastrado ⇒ CALENDARIO_NAO_CONFIGURADO uma vez (não verificável, nunca “ok”)", () => {
    expect(codes(inspectBars([ok("2030-03-05T13:32:00"), ok("2030-03-05T13:33:00")], base).issues)).toEqual(["CALENDARIO_NAO_CONFIGURADO@2030-03-05 13:32"]);
  });

  it("último negócio fora da faixa máxima–mínima do próprio minuto ⇒ ULTIMO_NEGOCIO_FORA_DO_CANDLE", () => {
    const series = [bar("2026-11-11T13:32:00", "13.40", "13.41", "13.39", "13.40")];
    const trade = (price: string, sp: string) => ({ price, marketTimestamp: at(sp) });
    expect(codes(inspectBars(series, { ...base, lastTrade: trade("13.45", "2026-11-11T13:32:41") }).issues)).toEqual(["ULTIMO_NEGOCIO_FORA_DO_CANDLE@2026-11-11 13:32"]);
    expect(inspectBars(series, { ...base, lastTrade: trade("13.41", "2026-11-11T13:32:41") }).issues).toEqual([]);
    // Negócio de um minuto que ainda não tem candle (coleta de 2 s em andamento): não é inconsistência.
    expect(inspectBars(series, { ...base, lastTrade: trade("13.50", "2026-11-11T13:33:05") }).issues).toEqual([]);
  });

  it("resumo: pregões presentes e minutos sem negócio dentro do pregão (liquidez, não erro)", () => {
    const series = [ok("2026-11-10T17:54:00"), ok("2026-11-11T10:00:00"), ok("2026-11-11T10:01:00"), ok("2026-11-11T10:05:00")];
    const { summary, issues } = inspectBars(series, base);
    expect(issues).toEqual([]);
    expect(summary).toEqual({
      bars: 4,
      sessions: ["2026-11-10", "2026-11-11"],
      minutesWithoutTrades: 3,
      longestGapMinutes: 3,
      coverage: [
        { session: "2026-11-10", first: "17:54", last: "17:54", bars: 1 },
        { session: "2026-11-11", first: "10:00", last: "10:05", bars: 3 },
      ],
    });
  });
});

describe("inspectBars — cobertura de cada pregão (lacuna de coleta no começo ou no fim)", () => {
  const base = { market: "LOTE_PADRAO" as const, calendar: B3_CALENDAR };

  it("03/11 real: 1º candle às 11:09 (69 min depois da abertura) ⇒ COBERTURA_INCOMPLETA; 10:11 (dia normal) não", () => {
    const series = [ok("2026-11-03T11:09:00"), ok("2026-11-03T17:54:00"), ok("2026-11-04T10:11:00"), ok("2026-11-04T17:54:00")];
    const { issues, summary } = inspectBars(series, { ...base, now: at("2026-11-11T12:00:00") });
    expect(codes(issues)).toEqual(["COBERTURA_INCOMPLETA@2026-11-03 11:09"]);
    expect(summary.coverage).toEqual([
      { session: "2026-11-03", first: "11:09", last: "17:54", bars: 2 },
      { session: "2026-11-04", first: "10:11", last: "17:54", bars: 2 },
    ]);
  });

  it("pregão encerrado que para cedo (último às 15:24) ⇒ COBERTURA_INCOMPLETA; o mesmo pregão ainda aberto não", () => {
    const series = [ok("2026-11-11T10:02:00"), ok("2026-11-11T15:24:00")];
    expect(codes(inspectBars(series, { ...base, now: at("2026-11-11T19:00:00") }).issues)).toEqual(["COBERTURA_INCOMPLETA@2026-11-11 15:24"]);
    expect(inspectBars(series, { ...base, now: at("2026-11-11T15:25:00") }).issues).toEqual([]);
  });
});
