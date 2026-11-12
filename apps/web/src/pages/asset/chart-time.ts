import { TickMarkType, type Time, type UTCTimestamp } from "lightweight-charts";

// Tempo do gráfico (ADR-0011; auditoria temporal de 11/11/2026). O Lightweight Charts 5.2 não tem fuso de exibição:
// desenha `UTCTimestamp` (segundos) no relógio UTC. A API entrega o INÍCIO de cada candle como instante real (ISO, UTC);
// aqui ele vira o relógio de São Paulo escrito como UTC — só no desenho, o dado original fica intacto. Mesma convenção
// do MT5 e da XP (gravação de 11/11: 13 candles com o mesmo rótulo e o mesmo OHLC nas três telas).

/** São Paulo é UTC−3 fixo (sem horário de verão desde 2019), como o calendário B3 e o servidor MT5 medido. */
const SAO_PAULO_OFFSET_S = -3 * 3_600;

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Início do candle (ISO) ⇒ segundos do relógio de São Paulo, o tempo que o gráfico desenha. */
export const toChartTime = (iso: string) => (Date.parse(iso) / 1000 + SAO_PAULO_OFFSET_S) as UTCTimestamp;

/** Etiqueta do cursor no eixo do tempo: “09/11 17:40”; no diário, “09/11/2026”. */
export function crosshairTime(time: Time): string {
  const d = new Date((time as number) * 1000);
  const day = `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}`;
  return d.getUTCHours() === 0 && d.getUTCMinutes() === 0 ? `${day}/${d.getUTCFullYear()}` : `${day} ${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}

/** Marcas do eixo: separador de dia como no Home Broker (“10/11”); o horário já vem no relógio de São Paulo. */
export function tickMarkTime(time: number, type: TickMarkType): string {
  const d = new Date(time * 1000);
  if (type === TickMarkType.DayOfMonth) return `${pad2(d.getUTCDate())}/${pad2(d.getUTCMonth() + 1)}`;
  if (type === TickMarkType.Month) return `${pad2(d.getUTCMonth() + 1)}/${d.getUTCFullYear()}`;
  if (type === TickMarkType.Year) return String(d.getUTCFullYear());
  return `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
}
