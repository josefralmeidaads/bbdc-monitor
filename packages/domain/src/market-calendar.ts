import { SAO_PAULO_OFFSET_MS } from "./symbols.js";
/** Datas no formato `aaaa-mm-dd` e horários `HH:mm`, sempre no fuso de São Paulo. */
export type IsoDate = string;
export type ClockTime = string;

export type MarketStatus = "PRE_ABERTURA" | "ABERTO" | "CALL_FECHAMENTO" | "FECHADO" | "SEM_PREGAO";

export interface TradingHours {
  validFrom: IsoDate;
  /** Inclusive. */
  validTo: IsoDate;
  preOpen: ClockTime;
  open: ClockTime;
  closingCall: ClockTime;
  close: ClockTime;
}

export interface B3Calendar {
  version: string;
  /** Anos cujos feriados foram cadastrados; fora deles o calendário é “não configurado”. */
  holidayYears: readonly number[];
  holidays: readonly { date: IsoDate; description: string }[];
  /** Pregões com abertura especial (ex.: Quarta-feira de Cinzas às 13h). */
  specialSessions: readonly { date: IsoDate; open: ClockTime; description: string }[];
  tradingHours: readonly TradingHours[];
}

/** `configured: false` ⇒ não há como saber se há pregão: quem chama não coleta nem supõe nada (fail-closed). */
export type MarketClock = { configured: true; date: IsoDate; status: MarketStatus } | { configured: false; date: IsoDate };

export interface ClosedSession {
  date: IsoDate;
  closingCallStart: Date;
  close: Date;
}

const DAY_MS = 86_400_000;
/** Pré-abertura mínima antes da abertura quando o calendário não informa outra. */
const MIN_PRE_OPEN_MINUTES = 15;
/** Quantos dias para trás procurar o último pregão (cobre feriados emendados). */
const MAX_LOOKBACK_DAYS = 10;

function localParts(at: Date): { date: IsoDate; minutes: number; weekday: number } {
  const local = new Date(at.getTime() + SAO_PAULO_OFFSET_MS);
  return {
    date: local.toISOString().slice(0, 10),
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
    weekday: local.getUTCDay(),
  };
}

function toMinutes(time: ClockTime): number {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

function atSaoPaulo(date: IsoDate, time: ClockTime): Date {
  return new Date(`${date}T${time}:00.000-03:00`);
}

function previousDate(date: IsoDate): IsoDate {
  return new Date(new Date(`${date}T00:00:00.000Z`).getTime() - DAY_MS).toISOString().slice(0, 10);
}

interface DaySchedule {
  hours: TradingHours;
  open: ClockTime;
  isTradingDay: boolean;
}

/** Grade de horários vigente na data, ou `undefined`. */
function gradeFor(date: IsoDate, calendar: B3Calendar): TradingHours | undefined {
  return calendar.tradingHours.find((grade) => grade.validFrom <= date && date <= grade.validTo);
}

/** Início do call de fechamento do dia (`17:55` na grade de 03/11/2026), ou `null` fora da grade cadastrada. */
export function closingCallStart(date: IsoDate, calendar: B3Calendar): Date | null {
  const hours = gradeFor(date, calendar);
  return hours ? atSaoPaulo(date, hours.closingCall) : null;
}

/** Abertura do pregão do dia (10:00, ou a especial: Cinzas às 13:00); `null` sem pregão ou fora do calendário cadastrado. */
export function sessionOpen(date: IsoDate, calendar: B3Calendar): Date | null {
  const schedule = scheduleFor(date, new Date(`${date}T12:00:00.000Z`).getUTCDay(), calendar);
  return schedule?.isTradingDay ? atSaoPaulo(date, schedule.open) : null;
}

/** `null` ⇒ dia fora do calendário cadastrado (ano sem feriados ou sem grade vigente). */
function scheduleFor(date: IsoDate, weekday: number, calendar: B3Calendar): DaySchedule | null {
  if (!calendar.holidayYears.includes(Number(date.slice(0, 4)))) return null;
  const hours = gradeFor(date, calendar);
  if (!hours) return null;
  const isWeekend = weekday === 0 || weekday === 6;
  const isHoliday = calendar.holidays.some((holiday) => holiday.date === date);
  const special = calendar.specialSessions.find((session) => session.date === date);
  return { hours, open: special?.open ?? hours.open, isTradingDay: !isWeekend && !isHoliday };
}

function statusAt(minutes: number, schedule: DaySchedule): MarketStatus {
  if (!schedule.isTradingDay) return "SEM_PREGAO";
  const open = toMinutes(schedule.open);
  const preOpen = Math.min(toMinutes(schedule.hours.preOpen), open - MIN_PRE_OPEN_MINUTES);
  const call = toMinutes(schedule.hours.closingCall);
  const close = toMinutes(schedule.hours.close);
  if (minutes >= preOpen && minutes < open) return "PRE_ABERTURA";
  if (minutes >= open && minutes < call) return "ABERTO";
  if (minutes >= call && minutes < close) return "CALL_FECHAMENTO";
  return "FECHADO";
}

/** Status do mercado B3 em `now` (spec 040: `marketStatus`). */
export function marketClock(now: Date, calendar: B3Calendar): MarketClock {
  const { date, minutes, weekday } = localParts(now);
  const schedule = scheduleFor(date, weekday, calendar);
  return schedule ? { configured: true, date, status: statusAt(minutes, schedule) } : { configured: false, date };
}

/** Último pregão cujo fechamento já aconteceu em `now`; `null` se o calendário não cobre o caminho. */
export function lastClosedSession(now: Date, calendar: B3Calendar): ClosedSession | null {
  let { date, weekday } = localParts(now);
  for (let back = 0; back <= MAX_LOOKBACK_DAYS; back += 1) {
    const schedule = scheduleFor(date, weekday, calendar);
    if (!schedule) return null;
    if (schedule.isTradingDay) {
      const close = atSaoPaulo(date, schedule.hours.close);
      if (close.getTime() <= now.getTime()) {
        return { date, closingCallStart: atSaoPaulo(date, schedule.hours.closingCall), close };
      }
    }
    date = previousDate(date);
    weekday = (weekday + 6) % 7;
  }
  return null;
}

/** Dia do pregão inteiro em São Paulo: `from` = 00:00, `to` = 00:00 do dia seguinte (exclusivo). */
export function sessionDayBounds(date: IsoDate): { from: Date; to: Date } {
  const from = atSaoPaulo(date, "00:00");
  return { from, to: new Date(from.getTime() + DAY_MS) };
}

/** `HH:mm` em São Paulo (relatórios das barras M1). */
export function saoPauloTime(at: Date): ClockTime {
  return new Date(at.getTime() + SAO_PAULO_OFFSET_MS).toISOString().slice(11, 16);
}

/** Folga dos jobs pós-pregão: o leilão de fechamento sai depois das 18h (18:05:31 em 10/11/2026). */
export const POST_SESSION_SETTLE_MS = 30 * 60_000;

export interface SettledSessionsOptions {
  /** Folga depois do fechamento (o leilão de fechamento sai depois das 18h). */
  settleMs: number;
  /** Último pregão já tratado (exclusivo), ou `null`. */
  after: IsoDate | null;
  /** Quantos pregões no máximo (os mais novos). */
  limit: number;
}

/**
 * Pregões cujo fechamento + `settleMs` já passou em `now` e posteriores a `after`, do mais antigo ao mais novo
 * (jobs pós-pregão: conferência das barras e backup alcançam os pregões perdidos com o PC desligado).
 */
export function settledSessions(now: Date, calendar: B3Calendar, { settleMs, after, limit }: SettledSessionsOptions): ClosedSession[] {
  const found: ClosedSession[] = [];
  let cursor = new Date(now.getTime() - settleMs);
  while (found.length < limit) {
    const session = lastClosedSession(cursor, calendar);
    if (!session || (after !== null && session.date <= after)) break;
    found.push(session);
    cursor = new Date(sessionDayBounds(session.date).from.getTime() - 1);
  }
  return found.reverse();
}
