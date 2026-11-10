import type { HoldingDto } from "@bbdc/contracts";
import { compareDecimal, sortRows } from "@bbdc/ui";

export type HoldingSort = "position" | "result" | "symbol";

export const HOLDING_SORT_LABEL: Record<HoldingSort, string> = {
  position: "Maior posição",
  result: "Maior resultado",
  symbol: "Ticker (A–Z)",
};

/** Decrescente, com “sem cotação” (`null`) sempre no fim: nada sem preço sobe para o topo. */
const byDecimalDesc = (pick: (h: HoldingDto) => string | null) => (a: HoldingDto, b: HoldingDto) => {
  const va = pick(a);
  const vb = pick(b);
  if (va === null || vb === null) return va === vb ? 0 : va === null ? 1 : -1;
  return compareDecimal(vb, va);
};

const COMPARE: Record<HoldingSort, (a: HoldingDto, b: HoldingDto) => number> = {
  position: byDecimalDesc((h) => h.marketValue),
  result: byDecimalDesc((h) => h.grossPnlPct),
  symbol: (a, b) => a.symbol.localeCompare(b.symbol, "pt-BR"),
};

/** Ordenação estável e sem mexer na lista da API (decimais comparados como texto, nunca `number`). */
export function sortHoldings(holdings: readonly HoldingDto[], sort: HoldingSort): HoldingDto[] {
  return sortRows(holdings, COMPARE[sort], "asc");
}
