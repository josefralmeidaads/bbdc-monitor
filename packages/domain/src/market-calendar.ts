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

/** São Paulo: UTC−3 fixo (sem horário de verão desde 2019). */
const SAO_PAULO_OFFSET_MS = -3 * 3_600_000;
const DAY_MS = 86_400_000;
/** Coleta pós-fechamento: 45 min depois do fim do call, para o atraso de ~30 min da brapi já ter passado. */
const POST_CLOSE_DELAY_MIN = 45;
const SLOT_MINUTES = 15;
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

/** `null` ⇒ dia fora do calendário cadastrado (ano sem feriados ou sem grade vigente). */
function scheduleFor(date: IsoDate, weekday: number, calendar: B3Calendar): DaySchedule | null {
  if (!calendar.holidayYears.includes(Number(date.slice(0, 4)))) return null;
  const hours = calendar.tradingHours.find((grade) => grade.validFrom <= date && date <= grade.validTo);
  if (!hours) return null;
  const isWeekend = weekday === 0 || weekday === 6;
  const isHoliday = calendar.holidays.some((holiday) => holiday.date === date);
  const special = calendar.specialSessions.find((session) => session.date === date);
  return { hours, open: special?.open ?? hours.open, isTradingDay: !isWeekend && !isHoliday };
}

function statusAt(minutes: number, schedule: DaySchedule): MarketStatus {
  if (!schedule.isTradingDay) return "SEM_PREGAO";
  const open = toMinutes(schedule.open);
  const preOpen = Math.min(toMinutes(schedule.hours.preOpen), open - SLOT_MINUTES);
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

/**
 * Janela de coleta que `now` ocupa (ADR-0005: a cada 15 min no pregão + 1 pós-fechamento), ou `null`.
 * O worker coleta uma vez por janela; a chave é estável para deduplicar entre ticks e reinícios.
 */
export function collectionSlot(now: Date, calendar: B3Calendar): string | null {
  const { date, minutes, weekday } = localParts(now);
  const schedule = scheduleFor(date, weekday, calendar);
  if (!schedule) return null;
  const status = statusAt(minutes, schedule);
  if (status === "ABERTO" || status === "CALL_FECHAMENTO") {
    const slot = minutes - (minutes % SLOT_MINUTES);
    const hh = String(Math.floor(slot / 60)).padStart(2, "0");
    const mm = String(slot % 60).padStart(2, "0");
    return `${date}T${hh}:${mm}`;
  }
  if (status === "FECHADO" && minutes >= toMinutes(schedule.hours.close) + POST_CLOSE_DELAY_MIN) return `${date}:pos-fechamento`;
  return null;
}
