import { TickMarkType } from "lightweight-charts";
import { describe, expect, it } from "vitest";
import { formatDayMonth, formatTime } from "../../format.js";
import { crosshairTime, tickMarkTime, toChartTime } from "./chart-time.js";

// Auditoria temporal (11/11/2026). Fonte independente dos valores esperados: a gravação XP × MT5 × JFA do mesmo dia —
// o candle que o MT5 (servidor UTC−3, medido) e a XP rotulam “13:32” é o intervalo [16:32:00Z, 16:33:00Z).
// O Lightweight Charts 5.2 desenha `UTCTimestamp` (SEGUNDOS) no relógio UTC: o eixo só mostra 13:32 se o tempo
// entregue a ele for o relógio de São Paulo escrito como UTC.
describe("tempo do gráfico — o candle 13:32 de São Paulo é o intervalo [16:32Z, 16:33Z)", () => {
  it("entrega segundos inteiros (nunca milissegundos) com o relógio de São Paulo", () => {
    const time = toChartTime("2026-11-11T16:32:00.000Z");
    expect(Number.isInteger(time)).toBe(true);
    expect(time).toBe(Date.UTC(2026, 10, 11, 13, 32) / 1000); // “13:32” no relógio do gráfico
    expect(time).toBeLessThan(10_000_000_000); // em ms seria ~1,79e12 e o eixo iria para o ano 58.000
  });

  it("rótulo do cursor é o INÍCIO do candle, como MT5 e XP (nunca o fim)", () => {
    expect(crosshairTime(toChartTime("2026-11-11T16:32:00.000Z"))).toBe("11/11 13:32");
    expect(crosshairTime(toChartTime("2026-11-11T16:33:00.000Z"))).toBe("11/11 13:33");
  });

  it("virada de hora e de pregão", () => {
    expect(crosshairTime(toChartTime("2026-11-11T16:59:00.000Z"))).toBe("11/11 13:59");
    expect(crosshairTime(toChartTime("2026-11-11T17:00:00.000Z"))).toBe("11/11 14:00");
    expect(crosshairTime(toChartTime("2026-11-11T20:54:00.000Z"))).toBe("11/11 17:54"); // último M1 do pregão
    expect(crosshairTime(toChartTime("2026-11-12T13:00:00.000Z"))).toBe("12/11 10:00"); // 1º do pregão seguinte
  });

  it("candle diário começa à 00:00 de São Paulo (03:00Z) e mostra só a data", () => {
    expect(crosshairTime(toChartTime("2026-11-11T03:00:00.000Z"))).toBe("11/11/2026");
  });

  it("eixo do tempo: hora no relógio de São Paulo e separador de dia como o Home Broker", () => {
    const t = toChartTime("2026-11-11T16:30:00.000Z");
    expect(tickMarkTime(t, TickMarkType.Time)).toBe("13:30");
    expect(tickMarkTime(t, TickMarkType.TimeWithSeconds)).toBe("13:30");
    expect(tickMarkTime(t, TickMarkType.DayOfMonth)).toBe("11/11");
    expect(tickMarkTime(t, TickMarkType.Month)).toBe("11/2026");
    expect(tickMarkTime(t, TickMarkType.Year)).toBe("2026");
  });
});

// Missão de consolidação (11/11/2026), P3: o eixo do gráfico usa −3 h fixo; os textos de horário usam o fuso IANA
// `America/Sao_Paulo` (format.ts). Regressão: os dois concordam em TODAS as horas de 2026 (Brasil sem horário de verão
// desde 2019). Em jan/2019 (havia horário de verão, UTC−2) eles divergiriam — por isso o −3 fixo só vale para dados de
// 2019 em diante; o app só tem pregões de nov/2026.
describe("eixo do gráfico (−3 fixo) × textos de horário (IANA America/Sao_Paulo)", () => {
  it("mesma data e hora em todas as 8.760 horas de 2026", () => {
    const divergent: string[] = [];
    for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 3_600_000) {
      const iso = new Date(t).toISOString();
      const axis = `${tickMarkTime(toChartTime(iso), TickMarkType.DayOfMonth)} ${tickMarkTime(toChartTime(iso), TickMarkType.Time)}`;
      const text = `${formatDayMonth(iso)} ${formatTime(iso)}`;
      if (axis !== text) divergent.push(`${iso}: eixo ${axis} × texto ${text}`);
    }
    expect(divergent).toEqual([]);
  });

  it("documenta o limite: em 15/01/2019 (horário de verão) o texto IANA diz 14:32 e o eixo fixo diria 13:32", () => {
    const iso = "2019-01-15T16:32:00.000Z";
    expect(formatTime(iso)).toBe("14:32");
    expect(crosshairTime(toChartTime(iso))).toBe("15/01 13:32");
  });
});
