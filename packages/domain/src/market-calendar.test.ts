import { describe, expect, it } from "vitest";
import { B3_CALENDAR } from "./b3-calendar.js";
import { lastClosedSession, marketClock, saoPauloTime, sessionDayBounds, settledSessions } from "./market-calendar.js";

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

describe("settledSessions — pregões já assentados (fechamento + folga) para os jobs pós-pregão (bloco 0)", () => {
  const dates = (list: { date: string }[]) => list.map((s) => s.date);
  const settleMs = 30 * 60_000;

  it("PC desligado desde sexta 06/11: na quarta 11/11 às 09:00 devolve 09/11 e 10/11, do mais antigo ao mais novo", () => {
    expect(dates(settledSessions(sp("2026-11-11", "09:00"), B3_CALENDAR, { settleMs, after: "2026-11-06", limit: 5 }))).toEqual(["2026-11-09", "2026-11-10"]);
  });

  it("o pregão do dia só conta depois de fechamento + folga (18:00 + 30 min)", () => {
    expect(dates(settledSessions(sp("2026-11-11", "18:29"), B3_CALENDAR, { settleMs, after: "2026-11-10", limit: 5 }))).toEqual([]);
    expect(dates(settledSessions(sp("2026-11-11", "18:30"), B3_CALENDAR, { settleMs, after: "2026-11-10", limit: 5 }))).toEqual(["2026-11-11"]);
  });

  it("limite: fica com os mais novos; sem referência anterior, só o último", () => {
    expect(dates(settledSessions(sp("2026-11-11", "09:00"), B3_CALENDAR, { settleMs, after: null, limit: 1 }))).toEqual(["2026-11-10"]);
    expect(dates(settledSessions(sp("2026-11-11", "09:00"), B3_CALENDAR, { settleMs, after: "2026-11-03", limit: 2 }))).toEqual(["2026-11-09", "2026-11-10"]);
  });
});

describe("sessionDayBounds / saoPauloTime", () => {
  it("dia do pregão inteiro em São Paulo: 00:00 de 10/11 (03:00Z) até 00:00 de 11/11", () => {
    expect(sessionDayBounds("2026-11-10")).toEqual({ from: new Date("2026-11-10T03:00:00.000Z"), to: new Date("2026-11-11T03:00:00.000Z") });
  });

  it("leilão de 10/11 às 21:05:31Z é 18:05 em São Paulo", () => {
    expect(saoPauloTime(new Date("2026-11-10T21:05:31.000Z"))).toBe("18:05");
  });
});
