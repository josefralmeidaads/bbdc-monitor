import type { CandleTrend } from "./candle-trend.js";

/** Cores do tema que a etiqueta usa (todas de `tokens.css`, ADR-0009). */
export interface TagPalette {
  sheet: string;
  ground: string;
  ink: string;
  ink2: string;
  gain: string;
  up: string;
  down: string;
}

/**
 * `#rgb` ou `#rrggbb` ⇒ [r, g, b]; `null` se não for hex. O build minifica o CSS (`#ffffff` ⇒ `#fff`): sem expandir,
 * o tema claro do celular era lido como escuro (auditoria de 11/11/2026).
 */
function rgbOf(hex: string): [number, number, number] | null {
  const digits = hex.trim().replace(/^#/, "");
  const full = /^[0-9a-f]{3}$/i.test(digits) ? [...digits].map((d) => d + d).join("") : digits;
  if (!/^[0-9a-f]{6}$/i.test(full)) return null;
  return [0, 2, 4].map((i) => Number.parseInt(full.slice(i, i + 2), 16)) as [number, number, number];
}

/** Mistura opaca de duas cores hex (`t` = peso de `a`): o canvas da biblioteca ignora alfa nas etiquetas. */
export function mixHex(a: string, b: string, t: number): string {
  const [x, y] = [rgbOf(a) ?? [0, 0, 0], rgbOf(b) ?? [0, 0, 0]];
  return `#${x.map((c, i) => Math.round(c * t + y[i]! * (1 - t)).toString(16).padStart(2, "0")).join("")}`;
}

/** Tema escuro? (luminância do fundo do painel) — as etiquetas do eixo ficam escuras nos dois temas, como na XP. */
export function isDark(hex: string): boolean {
  const rgb = rgbOf(hex);
  if (!rgb) return true;
  const [r, g, b] = rgb;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128;
}

/** Fundo das etiquetas escuras do eixo: quase preto no escuro, tinta escura no claro. */
export const tagDark = (p: Pick<TagPalette, "sheet" | "ground" | "ink">) => (isDark(p.sheet) ? p.ground : p.ink);

/** Peso do verde na caixa: verde-escuro sobre o fundo escuro das etiquetas (print da XP: caixa ~#02311d). */
const BOX_GAIN_WEIGHT = 0.25;

/**
 * Etiqueta do último preço como o Home Broker (ticket 43): **caixa verde-escura fixa** com o preço em texto claro e
 * **seta** na direção do último negócio (`trendAt`: verde alta, vermelho queda, cinza estável). A caixa nunca muda com
 * a direção: são elementos independentes. A linha tracejada acompanha a seta.
 */
export function lastPriceTagColors(trend: CandleTrend, p: TagPalette): { box: string; text: string; arrow: string } {
  return {
    box: mixHex(p.gain, tagDark(p), BOX_GAIN_WEIGHT),
    text: isDark(p.sheet) ? p.ink : p.sheet,
    arrow: { up: p.up, down: p.down, flat: p.ink2 }[trend],
  };
}
