import { describe, expect, it } from "vitest";
import { formatSessionDayMonth, formatSignedBrlPct, saoPauloSessionDate } from "./format.js";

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
