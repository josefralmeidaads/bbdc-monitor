import { describe, expect, it } from "vitest";
import { formatSessionDayMonth, parseMoneyInput, formatShares, formatSignedBrlPct, formatTurnoverEstimate, formatVolume, saoPauloSessionDate } from "./format.js";

// Volume do candle escrito como o cabeçalho do Home Broker (prints de 10/11/2026: 16:56 "2,10K", 17:31 "17,70K").
describe("volume do candle como o Home Broker", () => {
  it("2 casas e K/M", () => {
    expect(formatVolume("2100")).toBe("2,10K");
    expect(formatVolume("17700")).toBe("17,70K");
    expect(formatVolume("964700")).toBe("964,70K");
    expect(formatVolume("6720500")).toBe("6,72M");
    expect(formatVolume("850")).toBe("850");
  });

  // Print da XP de 12/11/2026 (candle 17:54 de 11/11, 1.159.200 ações): o Home Broker mostra "1,15M" — corta a 3ª casa,
  // não arredonda (o app mostrava "1,16M"). Só texto, sem `number`.
  it("corta, não arredonda: 1.159.200 ⇒ 1,15M; 1.999 ⇒ 1,99K; 999.999 ⇒ 999,99K", () => {
    expect(formatVolume("1159200")).toBe("1,15M");
    expect(formatVolume("1999")).toBe("1,99K");
    expect(formatVolume("999999")).toBe("999,99K");
    expect(formatVolume("1000")).toBe("1,00K");
    expect(formatVolume("1000000")).toBe("1,00M");
  });
});

describe("formatação da tela Posição (ticket 36)", () => {
  it("data do pregão vira dd/mm só por texto (nunca lida como meia-noite UTC, que daria o dia anterior em SP)", () => {
    expect(formatSessionDayMonth("2026-11-09")).toBe("09/11");
    expect(formatSessionDayMonth("2026-12-31")).toBe("31/12");
  });

  it("pregão de São Paulo de um instante ISO: 23h30 de SP em 09/11 ainda é 09/11, mesmo já sendo 10/11 em UTC", () => {
    expect(saoPauloSessionDate("2026-11-10T02:30:00.000Z")).toBe("2026-11-09");
    expect(saoPauloSessionDate("2026-11-10T17:27:02.000Z")).toBe("2026-11-10");
  });

  it("resultado em reais e percentual com sinal tipográfico", () => {
    expect(formatSignedBrlPct("22.40", "4.41")).toBe("+R$ 22,40 (+4,41%)");
    expect(formatSignedBrlPct("-6.00", "-1.12")).toBe("−R$ 6,00 (−1,12%)");
  });
});

// Lista de ativos (10/11/2026, conferida com o MT5 e a corretora): ações exatas e volume financeiro ESTIMADO, com "≈".
describe("volume do dia na Lista de ativos", () => {
  it("ações negociadas por extenso, com ponto de milhar (texto, sem float)", () => {
    expect(formatShares("6720500")).toBe("6.720.500");
    expect(formatShares("111859")).toBe("111.859");
    expect(formatShares("35")).toBe("35");
  });

  it("volume financeiro estimado sempre com “≈”: 89.517.418,00 ⇒ ≈ R$ 89,5 mi (a corretora mostra 89,51M)", () => {
    expect(formatTurnoverEstimate("89517418.00")).toBe("≈ R$ 89,5 mi");
    expect(formatTurnoverEstimate("1494170.24")).toBe("≈ R$ 1,5 mi");
    expect(formatTurnoverEstimate("687462.00")).toBe("≈ R$ 687,5 mil");
    expect(formatTurnoverEstimate("472.50")).toBe("≈ R$ 472,50");
  });
});

describe("parseMoneyInput — texto digitado ⇒ string decimal do contrato (sem conta nenhuma)", () => {
  it.each([
    ["473,90", "473.90"],
    ["13,54", "13.54"],
    ["1.234,50", "1234.50"],
    ["0,00", "0.00"],
    [" 473,9 ", "473.90"],
    ["473", "473.00"],
    ["473.90", "473.90"],
  ])("%j ⇒ %j", (typed, expected) => {
    expect(parseMoneyInput(typed)).toBe(expected);
  });

  it.each(["", "abc", "-1,00", "1,234", "12,3,4", "1.23.4,00"])("%j ⇒ null (não adivinha)", (typed) => {
    expect(parseMoneyInput(typed)).toBeNull();
  });
});
