// RNF-02: datas em dd/MM/yyyy HH:mm no fuso de São Paulo.
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Sao_Paulo",
});

export const formatDateTime = (iso: string): string => dateTime.format(new Date(iso)).replace(", ", " ");

const dateTimeSeconds = new Intl.DateTimeFormat("pt-BR", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
  timeZone: "America/Sao_Paulo",
});

/** Com segundos, para fontes que atualizam em segundos (MT5, ADR-0010): "09/11/2026 17:19:39". */
export const formatDateTimeSeconds = (iso: string): string => dateTimeSeconds.format(new Date(iso)).replace(", ", " ");

const timeSeconds = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23", timeZone: "America/Sao_Paulo" });

/** Só a hora do negócio, em São Paulo: "10:19:42". */
export const formatTimeSeconds = (iso: string): string => timeSeconds.format(new Date(iso));

const NBSP = " ";
const MINUS = "−"; // sinal de menos tipográfico (DESIGN.md › regra do sinal)
const DECIMAL = /^(-?)(\d+)\.(\d{2})$/;

/**
 * Formata a string decimal da API ("1000.00") em pt-BR ("1.000,00") só com texto:
 * dinheiro nunca passa por `number` (DR-01). Entrada fora do contrato ⇒ erro, nunca um valor inventado.
 */
function formatDecimal(value: string): { negative: boolean; text: string } {
  const match = DECIMAL.exec(value);
  if (!match) throw new Error(`Valor decimal fora do contrato: ${value}`);
  const [, sign = "", integer = "0", cents = "00"] = match;
  const grouped = integer.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  const isZero = /^0+$/.test(integer) && cents === "00";
  return { negative: sign === "-" && !isZero, text: `${grouped},${cents}` };
}

/** "531.20" ⇒ "R$ 531,20"; "-5.04" ⇒ "−R$ 5,04". */
export function formatBrl(value: string): string {
  const { negative, text } = formatDecimal(value);
  return `${negative ? MINUS : ""}R$${NBSP}${text}`;
}

type Sign = "up" | "down" | "flat";

function signOf(value: string): { sign: Sign; text: string } {
  const { negative, text } = formatDecimal(value);
  return { sign: text === "0,00" ? "flat" : negative ? "down" : "up", text };
}

const SIGN_PREFIX: Record<Sign, string> = { up: "+", down: MINUS, flat: "" };

/** Sempre com sinal: "22.80" ⇒ "+R$ 22,80"; zero fica sem sinal. */
export function formatSignedBrl(value: string): string {
  const { sign, text } = signOf(value);
  return `${SIGN_PREFIX[sign]}R$${NBSP}${text}`;
}

/** "4.48" ⇒ "+4,48%"; "-9.52" ⇒ "−9,52%". */
export function formatSignedPct(value: string): string {
  const { sign, text } = signOf(value);
  return `${SIGN_PREFIX[sign]}${text}%`;
}

/** Direção do delta a partir do texto decimal, sem converter para `number`. */
export const directionOf = (value: string): Sign => signOf(value).sign;

/** Idade da cotação (GLOSSARY: Idade): 2 ⇒ "há 2 s"; 60 ⇒ "há 1 min"; 25200 ⇒ "há 7 h"; 6660 ⇒ "há 1 h 51 min". */
export function formatAge(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return `há ${Math.max(0, Math.floor(seconds))} s`;
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 === 0 ? `há ${hours} h` : `há ${hours} h ${minutes % 60} min`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "há 1 dia" : `há ${days} dias`;
}

/** Preço sem o "R$" (eixo e OHLCV do gráfico, como no Home Broker): "13.55" ⇒ "13,55". */
export const formatPrice = (value: string): string => formatDecimal(value).text;

const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
/**
 * Volume de ações (não é dinheiro) como o Home Broker: "2100" ⇒ "2,10K"; "6720500" ⇒ "6,72M"; abaixo de mil, inteiro.
 * Corta a 3ª casa como a XP (print de 12/11/2026: 1.159.200 ⇒ "1,15M"), só com o texto do inteiro.
 */
export function formatVolume(shares: string): string {
  const digits = shares.replace(/^0+(?=\d)/, "");
  // Fora do contrato (`/^\d+$/`, validado pelo Zod): traço, nunca um número inventado nem exceção que apague a tela.
  if (!/^\d+$/.test(digits)) return "—";
  const [cut, suffix] = digits.length > 6 ? [6, "M"] : digits.length > 3 ? [3, "K"] : [0, ""];
  if (cut === 0) return digits;
  const integer = digits.slice(0, digits.length - cut);
  return `${integer},${digits.slice(digits.length - cut, digits.length - cut + 2)}${suffix}`;
}

/** Ações negociadas por extenso ("6720500" ⇒ "6.720.500"): só texto, inteiro da API. */
export const formatShares = (shares: string): string => shares.replace(/\B(?=(\d{3})+(?!\d))/g, ".");

/**
 * Volume financeiro ESTIMADO (ações × fechamento de cada minuto; spec 050 `turnoverEstimate`), sempre com “≈” porque
 * não é o número oficial: "89517418.00" ⇒ "≈ R$ 89,5 mi". Abaixo de mil, o valor inteiro. Exibição apenas (DR-01).
 */
export function formatTurnoverEstimate(value: string): string {
  const whole = value.split(".")[0] ?? "0";
  const text = whole.length < 4 ? formatBrl(value) : `R$${NBSP}${compact.format(Number(value)).replace(/\s/g, NBSP)}`;
  return `≈ ${text}`;
}

const time = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: "America/Sao_Paulo" });
const dayMonth = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", timeZone: "America/Sao_Paulo" });
/** "10:15" no fuso de São Paulo. */
export const formatTime = (iso: string): string => time.format(new Date(iso));
/** "10/11" no fuso de São Paulo. */
export const formatDayMonth = (iso: string): string => dayMonth.format(new Date(iso));

/** "+R$ 22,40 (+4,41%)": resultado em reais e em percentual, os dois com sinal. */
export const formatSignedBrlPct = (brl: string, pct: string): string => `${formatSignedBrl(brl)} (${formatSignedPct(pct)})`;

const isoDate = new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit", timeZone: "America/Sao_Paulo" });
/** Pregão (`AAAA-MM-DD`) de São Paulo de um instante ISO: "2026-11-10T02:30Z" ⇒ "2026-11-09". */
export const saoPauloSessionDate = (iso: string): string => isoDate.format(new Date(iso));

/** Data de pregão da API ("2026-11-09") ⇒ "09/11" só por texto: `new Date("2026-11-09")` é meia-noite UTC e daria 08/11 em SP. */
export const formatSessionDayMonth = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/**
 * Valor digitado pelo investidor (“473,90”, “1.234,50”, “473”) ⇒ string decimal do contrato (“473.90”). Só troca texto:
 * nenhuma conta com dinheiro na web. Ambíguo ou inválido (“1,234”, “-1,00”) ⇒ `null`.
 */
export function parseMoneyInput(typed: string): string | null {
  const text = typed.trim();
  const ptBr = /^(\d{1,3}(?:\.\d{3})+|\d+),(\d{1,2})$/.exec(text);
  const plain = /^(\d+)(?:\.(\d{2}))?$/.exec(text);
  const [integer, cents] = ptBr ? [ptBr[1]!.replaceAll(".", ""), ptBr[2]!] : plain ? [plain[1]!, plain[2] ?? "00"] : [null, null];
  if (integer === null) return null;
  return `${integer.replace(/^0+(?=\d)/, "")}.${cents.padEnd(2, "0")}`;
}

/** Data de pregão da API ("2026-11-11") ⇒ "11/11/2026", só por texto (mesmo motivo de `formatSessionDayMonth`). */
export const formatSessionDate = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
