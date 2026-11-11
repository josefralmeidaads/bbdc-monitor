import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsUpDown } from "lucide-react";
import { useId, useMemo, useState, type ReactNode } from "react";
import { pageWindow, sortRows, type SortDirection } from "../table.js";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  align?: "left" | "right";
  /** Célula de cabeçalho de linha (`<th scope="row">`), ex.: o horário do candle. */
  rowHeader?: boolean;
  /** Sem `compare` a coluna não ordena. Use `compareDecimal` para preço/volume (nunca `Number`). */
  compare?: (a: T, b: T) => number;
  /** Primeiro clique: números do maior para o menor (`desc`), texto de A a Z (`asc`). */
  firstDirection?: SortDirection;
  cell: (row: T) => ReactNode;
}

export interface DataTableProps<T> {
  /** Nome acessível da tabela (leitor de tela). */
  caption: string;
  /** Cabeçalho do painel, à esquerda (como “Lista de ativos” no Home Broker). */
  title: ReactNode;
  /** Cabeçalho do painel, à direita (contagem, fonte…). */
  meta?: ReactNode;
  rows: readonly T[];
  columns: ReadonlyArray<DataTableColumn<T>>;
  rowKey: (row: T) => string;
  /** Unidade no rodapé: “1–20 de 250 candles”. */
  noun?: string;
  defaultSort?: { key: string; direction: SortDirection };
  pageSizes?: readonly number[];
  /** `false`: sem rodapé de páginas (lista curta e fixa, como a Lista de ativos com 2 linhas). */
  paginate?: boolean;
}

const ariaSort = { asc: "ascending", desc: "descending" } as const;
const iconButton =
  "inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-ink-2 transition-colors duration-(--motion-fast) hover:bg-sheet-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent";

/**
 * Tabela de dados em painel (ADR-0009, estilo Home Broker): cantos de 8 px, cabeçalho e rodapé,
 * separadores suaves, hover leve, ordenação por coluna e paginação para não rolar demais.
 */
export function DataTable<T>({ caption, title, meta, rows, columns, rowKey, noun = "linhas", defaultSort, pageSizes = [20, 50, 100], paginate = true }: DataTableProps<T>) {
  const [sort, setSort] = useState(defaultSort ?? null);
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(pageSizes[0] ?? 20);
  const sizeId = useId();

  const sorted = useMemo(() => {
    const column = sort && columns.find((c) => c.key === sort.key);
    return column?.compare && sort ? sortRows(rows, column.compare, sort.direction) : [...rows];
  }, [rows, columns, sort]);
  const window = pageWindow(sorted.length, page, size);
  const visible = sorted.slice(window.from, window.to);
  const count = new Intl.NumberFormat("pt-BR");

  const toggle = (column: DataTableColumn<T>) => {
    setPage(0);
    setSort((current) =>
      current?.key === column.key
        ? { key: column.key, direction: current.direction === "asc" ? "desc" : "asc" }
        : { key: column.key, direction: column.firstDirection ?? "desc" },
    );
  };

  return (
    <div className="overflow-hidden rounded-md border border-rule bg-sheet">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-rule px-4 py-3">
        <span className="text-note font-semibold text-ink">{title}</span>
        {meta && <span className="text-detail text-ink-3">{meta}</span>}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-note tabular-nums">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-rule bg-sheet-2/60">
              {columns.map((column) => {
                const active = sort?.key === column.key ? sort.direction : null;
                const right = column.align === "right";
                const Icon = active === "asc" ? ArrowUp : active === "desc" ? ArrowDown : ChevronsUpDown;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={column.compare ? (active ? ariaSort[active] : "none") : undefined}
                    className={`px-4 py-1 text-detail font-semibold whitespace-nowrap text-ink-2 ${right ? "text-right" : "text-left"}`}
                  >
                    {column.compare ? (
                      <button
                        type="button"
                        onClick={() => toggle(column)}
                        className={`-mx-2 inline-flex min-h-11 cursor-pointer items-center gap-1 rounded-md px-2 transition-colors duration-(--motion-fast) hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${right ? "flex-row-reverse" : ""} ${active ? "text-ink" : ""}`}
                      >
                        {column.header}
                        <Icon aria-hidden size={14} strokeWidth={2} className={active ? "opacity-90" : "opacity-40"} />
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={rowKey(row)} className="border-b border-rule/50 transition-colors duration-(--motion-fast) last:border-b-0 hover:bg-sheet-2/50">
                {columns.map((column) => {
                  const className = `px-4 py-2.5 whitespace-nowrap ${column.align === "right" ? "text-right" : "text-left"}`;
                  return column.rowHeader ? (
                    <th key={column.key} scope="row" className={`${className} font-normal text-ink`}>
                      {column.cell(row)}
                    </th>
                  ) : (
                    <td key={column.key} className={`${className} text-ink-2`}>
                      {column.cell(row)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {paginate && <nav aria-label="Páginas da tabela" className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-rule px-4 py-1.5 text-detail text-ink-3">
        <span aria-live="polite">
          {sorted.length === 0 ? `0 ${noun}` : `${count.format(window.from + 1)}–${count.format(window.to)} de ${count.format(sorted.length)} ${noun}`}
        </span>
        <div className="flex items-center gap-3">
          <label htmlFor={sizeId}>Linhas por página</label>
          <select
            id={sizeId}
            value={size}
            onChange={(e) => {
              setSize(Number(e.target.value));
              setPage(0);
            }}
            className="min-h-11 rounded-md border border-rule bg-sheet px-2 text-detail text-ink"
          >
            {pageSizes.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
          <span className="whitespace-nowrap">
            Página {window.page + 1} de {window.pages}
          </span>
          <div className="flex">
            <button type="button" aria-label="Página anterior" disabled={window.page === 0} onClick={() => setPage(window.page - 1)} className={iconButton}>
              <ChevronLeft aria-hidden size={18} strokeWidth={2} />
            </button>
            <button type="button" aria-label="Próxima página" disabled={window.page >= window.pages - 1} onClick={() => setPage(window.page + 1)} className={iconButton}>
              <ChevronRight aria-hidden size={18} strokeWidth={2} />
            </button>
          </div>
        </div>
      </nav>}
    </div>
  );
}
