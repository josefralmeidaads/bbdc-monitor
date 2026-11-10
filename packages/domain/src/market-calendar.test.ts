import { describe, expect, it } from "vitest";
import { B3_CALENDAR } from "./b3-calendar.js";
import { lastClosedSession, marketClock } from "./market-calendar.js";

// Horários de São Paulo (UTC−3 fixo, sem horário de verão desde 2019) escritos como literais UTC.
const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);

describe("marketClock — grade B3 vigente desde 03/11/2026 (spec 040)", () => {
  it.each([
    ["2026-11-10", "09:44", "FECHADO"],
    ["2026-11-10", "09:45", "PRE_ABERTURA"],
    ["2026-11-10", "10:00", "ABERTO"],
    ["2026-11-10", "17:54", "ABERTO"],
    ["2026-11-10", "17:55", "CALL_FECHAMENTO"],
    ["2026-11-10", "17:59", "CALL_FECHAMENTO"],
    ["2026-11-10", "18:00", "FECHADO"],
    ["2026-11-14", "11:00", "SEM_PREGAO"], // sábado
    ["2026-11-15", "11:00", "SEM_PREGAO"], // domingo
    ["2026-11-20", "11:00", "SEM_PREGAO"], // Dia Nacional de Zumbi e Consciência Negra (sexta)
    ["2026-12-24", "11:00", "SEM_PREGAO"], // véspera de Natal sem sessão de negociação
    ["2026-12-31", "11:00", "SEM_PREGAO"],
  ] as const)("%s %s ⇒ %s", (date, time, status) => {
    expect(marketClock(sp(date, time), B3_CALENDAR)).toEqual({ configured: true, date, status });
  });

  it("2027 sem feriados publicados ⇒ calendário não configurado (nunca supõe dia útil)", () => {
    expect(marketClock(sp("2027-01-04", "11:00"), B3_CALENDAR)).toEqual({ configured: false, date: "2027-01-04" });
  });

  it("antes da vigência da grade cadastrada ⇒ não configurado (a grade anterior não foi cadastrada)", () => {
    expect(marketClock(sp("2026-10-30", "11:00"), B3_CALENDAR)).toEqual({ configured: false, date: "2026-10-30" });
  });

  it("a data é a de São Paulo, não a UTC: 22h de terça em SP já é quarta em UTC", () => {
    expect(marketClock(sp("2026-11-10", "22:00"), B3_CALENDAR)).toEqual({ configured: true, date: "2026-11-10", status: "FECHADO" });
  });
});

describe("lastClosedSession — último pregão encerrado", () => {
  it("depois das 18h, é o pregão do próprio dia", () => {
    expect(lastClosedSession(sp("2026-11-10", "19:00"), B3_CALENDAR)).toEqual({
      date: "2026-11-10",
      closingCallStart: sp("2026-11-10", "17:55"),
      close: sp("2026-11-10", "18:00"),
    });
  });

  it("durante o pregão ou antes da abertura, é o pregão anterior", () => {
    expect(lastClosedSession(sp("2026-11-10", "11:00"), B3_CALENDAR)?.date).toBe("2026-11-09");
    expect(lastClosedSession(sp("2026-11-10", "09:50"), B3_CALENDAR)?.date).toBe("2026-11-09");
  });

  it("sábado ⇒ sexta; segunda após feriado na sexta ⇒ quinta", () => {
    expect(lastClosedSession(sp("2026-11-14", "11:00"), B3_CALENDAR)?.date).toBe("2026-11-13");
    expect(lastClosedSession(sp("2026-11-23", "09:00"), B3_CALENDAR)?.date).toBe("2026-11-19");
  });

  it("se algum dia no caminho não está configurado ⇒ null", () => {
    expect(lastClosedSession(sp("2027-01-04", "11:00"), B3_CALENDAR)).toBeNull();
  });
});
