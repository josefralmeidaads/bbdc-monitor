/** Regras puras do `DataTable`: ordenar e paginar sem `float` (dinheiro e preço chegam como string decimal, DR-01). */

export type SortDirection = "asc" | "desc";

function parts(value: string): { negative: boolean; int: string; frac: string } {
  const trimmed = value.trim();
  const negative = trimmed.startsWith("-");
  const [rawInt = "", rawFrac = ""] = trimmed.replace(/^[-+]/, "").split(".");
  const int = rawInt.replace(/^0+/, "");
  const frac = rawFrac.replace(/0+$/, "");
  return { negative: negative && (int !== "" || frac !== ""), int, frac };
}

function compareAbs(a: { int: string; frac: string }, b: { int: string; frac: string }): number {
  if (a.int.length !== b.int.length) return a.int.length - b.int.length;
  if (a.int !== b.int) return a.int < b.int ? -1 : 1;
  const size = Math.max(a.frac.length, b.frac.length);
  const fa = a.frac.padEnd(size, "0");
  const fb = b.frac.padEnd(size, "0");
  return fa === fb ? 0 : fa < fb ? -1 : 1;
}

/** Compara strings decimais (`"13.48"`, `"-0.50"`, `"25000"`) dígito a dígito. */
export function compareDecimal(a: string, b: string): number {
  const pa = parts(a);
  const pb = parts(b);
  if (pa.negative !== pb.negative) return pa.negative ? -1 : 1;
  const abs = compareAbs(pa, pb);
  return pa.negative ? -abs : abs;
}

/** Ordenação estável (empates mantêm a ordem de chegada), sem mexer na lista original. */
export function sortRows<T>(rows: readonly T[], compare: (a: T, b: T) => number, direction: SortDirection): T[] {
  const sign = direction === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => sign * compare(a.row, b.row) || a.index - b.index)
    .map((x) => x.row);
}

/** Fatia da página `page` (base 0); página além do fim cai na última. */
export function pageWindow(total: number, page: number, size: number): { from: number; to: number; pages: number; page: number } {
  const pages = Math.max(1, Math.ceil(total / size));
  const current = Math.min(Math.max(0, page), pages - 1);
  const from = Math.min(current * size, total);
  return { from, to: Math.min(from + size, total), pages, page: current };
}
