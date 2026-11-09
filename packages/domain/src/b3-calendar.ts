import type { B3Calendar } from "./market-calendar.js";

/**
 * Calendário B3 versionado (spec 040, ticket 08 mínimo). Fonte única: edite só aqui e rode `pnpm test`.
 *
 * Feriados 2026 — texto literal da página oficial (lida em 09/11/2026):
 * https://www.b3.com.br/pt_br/solucoes/plataformas/puma-trading-system/para-participantes-e-traders/calendario-de-negociacao/feriados/
 * “Não haverá negociação nos mercados de renda variável, renda fixa privada, ETF de renda fixa e de derivativos listados”.
 * 2027 ainda não publicado na página em 09/11/2026 ⇒ datas de 2027 ficam “não configuradas” (decisão do
 * investidor em 09/11/2026: parar e avisar, nunca supor dia útil).
 *
 * Grade: nota oficial B3 / Ofício Circular 050/2026-VNC (R-01 §6) — pré-abertura 09h45, negociação 10h00–17h55,
 * call de fechamento 17h55–18h00; fracionário na mesma grade. `validTo` 14/03/2027 vem de fonte secundária
 * (provisório). A grade anterior (horário de verão dos EUA) não foi cadastrada: datas antes de 03/11/2026 ficam
 * “não configuradas”.
 */
export const B3_CALENDAR: B3Calendar = {
  version: "2026-11-09",
  holidayYears: [2026],
  holidays: [
    { date: "2026-01-01", description: "Confraternização Universal / New Year's Day" },
    { date: "2026-02-16", description: "Carnaval" },
    { date: "2026-02-17", description: "Carnaval" },
    { date: "2026-04-03", description: "Sexta-feira Santa" },
    { date: "2026-04-21", description: "Tiradentes" },
    { date: "2026-05-01", description: "Dia do Trabalho" },
    { date: "2026-06-04", description: "Corpus Christi" },
    { date: "2026-09-07", description: "Independência do Brasil" },
    { date: "2026-10-12", description: "Nossa Srª Aparecida" },
    { date: "2026-11-02", description: "Finados" },
    { date: "2026-11-20", description: "Dia Nacional de Zumbi e Consciência Negra" },
    { date: "2026-12-24", description: "Véspera de Natal (Expediente interno nas instituições bancárias sem sessão de negociação)" },
    { date: "2026-12-25", description: "Natal -  Christmas Day" },
    { date: "2026-12-31", description: "Expediente interno nas instituições bancárias (sem sessão de negociação na B3)" },
  ],
  specialSessions: [
    // “Quarta-feira de Cinzas - Horário especial de negociação”: “A negociação e o registro terão início às 13h.”
    { date: "2026-02-18", open: "13:00", description: "Quarta-feira de Cinzas" },
  ],
  tradingHours: [
    { validFrom: "2026-11-03", validTo: "2027-03-14", preOpen: "09:45", open: "10:00", closingCall: "17:55", close: "18:00" },
  ],
};
