import { describe, expect, it } from "vitest";
import { B3_CALENDAR } from "./b3-calendar.js";
import { classifyFreshness } from "./freshness.js";

const sp = (date: string, time: string, seconds = "00") => new Date(`${date}T${time}:${seconds}.000-03:00`);
/** Fonte com atraso declarado de ~30 min ⇒ tolerância max(10 min, 15 min) = 15 min ⇒ limite 45 min. */
const DELAY_30_MIN = 1800;

describe("classifyFreshness (spec 040, ADR-0006)", () => {
  it.each([
    ["11h25, negócio 11h00 ⇒ idade 25 min ⇒ ATRASADO", sp("2026-11-10", "11:25"), sp("2026-11-10", "11:00"), DELAY_30_MIN, "ATRASADO"],
    ["11h25, negócio 10h40 ⇒ 45 min, no limite ⇒ ATRASADO", sp("2026-11-10", "11:25"), sp("2026-11-10", "10:40"), DELAY_30_MIN, "ATRASADO"],
    ["11h25, negócio 10h20 ⇒ 65 min ⇒ DESATUALIZADO", sp("2026-11-10", "11:25"), sp("2026-11-10", "10:20"), DELAY_30_MIN, "DESATUALIZADO"],
    ["19h00, negócio 17h59 do mesmo pregão ⇒ ULTIMO_FECHAMENTO", sp("2026-11-10", "19:00"), sp("2026-11-10", "17:59"), DELAY_30_MIN, "ULTIMO_FECHAMENTO"],
    ["sábado, negócio sexta 17h58 ⇒ ULTIMO_FECHAMENTO", sp("2026-11-14", "11:00"), sp("2026-11-13", "17:58"), DELAY_30_MIN, "ULTIMO_FECHAMENTO"],
    ["feriado 20/11, negócio quinta 17h57 ⇒ ULTIMO_FECHAMENTO", sp("2026-11-20", "11:00"), sp("2026-11-19", "17:57"), DELAY_30_MIN, "ULTIMO_FECHAMENTO"],
    ["pré-abertura, negócio no call de ontem ⇒ ULTIMO_FECHAMENTO", sp("2026-11-10", "09:50"), sp("2026-11-09", "17:58"), DELAY_30_MIN, "ULTIMO_FECHAMENTO"],
    ["19h00, negócio 17h30 (antes do call) ⇒ DESATUALIZADO", sp("2026-11-10", "19:00"), sp("2026-11-10", "17:30"), DELAY_30_MIN, "DESATUALIZADO"],
    ["sábado, negócio de quinta ⇒ DESATUALIZADO", sp("2026-11-14", "11:00"), sp("2026-11-12", "17:58"), DELAY_30_MIN, "DESATUALIZADO"],
    ["feed de 15 min recebido agora ⇒ ATRASADO, não ao vivo", sp("2026-11-10", "14:00"), sp("2026-11-10", "13:45"), 900, "ATRASADO"],
    ["dado de idade zero sem contrato de tempo real ⇒ ATRASADO", sp("2026-11-10", "14:00"), sp("2026-11-10", "14:00"), DELAY_30_MIN, "ATRASADO"],
    ["manual (sem atraso declarado) com 5 min ⇒ ATRASADO", sp("2026-11-10", "14:00"), sp("2026-11-10", "13:55"), null, "ATRASADO"],
    ["manual com 12 min (limite 10 min) ⇒ DESATUALIZADO", sp("2026-11-09", "16:51"), sp("2026-11-09", "16:39"), null, "DESATUALIZADO"],
    ["relógio 30 s à frente (dentro da tolerância de 60 s) ⇒ ATRASADO", sp("2026-11-10", "14:00"), sp("2026-11-10", "14:00", "30"), DELAY_30_MIN, "ATRASADO"],
    ["negócio 2 min no futuro ⇒ INDISPONIVEL (rejeitado)", sp("2026-11-10", "14:00"), sp("2026-11-10", "14:02"), DELAY_30_MIN, "INDISPONIVEL"],
    ["calendário não configurado (2027) ⇒ DESATUALIZADO (não dá para confirmar)", sp("2027-01-04", "11:00"), sp("2027-01-04", "10:50"), DELAY_30_MIN, "DESATUALIZADO"],
  ] as const)("%s", (_case, now, marketTimestamp, declaredDelaySeconds, expected) => {
    expect(classifyFreshness({ marketTimestamp, declaredDelaySeconds }, now, B3_CALENDAR)).toBe(expected);
  });

  it("sem horário do negócio ⇒ INDISPONIVEL (UI mostra “NÃO INFORMADO”, nunca “0s”)", () => {
    expect(classifyFreshness({ marketTimestamp: null, declaredDelaySeconds: DELAY_30_MIN }, sp("2026-11-10", "14:00"), B3_CALENDAR)).toBe(
      "INDISPONIVEL",
    );
  });
});
