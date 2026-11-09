import DecimalJs from "decimal.js";

/** Decimal do domínio (DR-01): precisão 20, arredondamento HALF_UP. Proibido `number` para dinheiro. */
export const Decimal = DecimalJs.clone({ precision: 20, rounding: DecimalJs.ROUND_HALF_UP });
export type Decimal = InstanceType<typeof Decimal>;

/** String decimal com ponto (`"508.40"`), como vem do `NUMERIC` do PostgreSQL e dos contratos JSON. */
export type DecimalString = string;

/** Totais, preços exibidos e percentuais com 2 casas, HALF_UP (`"-48.40"`). Nunca `"-0.00"`. */
export function toFixed2(value: Decimal | DecimalString): DecimalString {
  const text = new Decimal(value).toFixed(2);
  return text === "-0.00" ? "0.00" : text;
}
