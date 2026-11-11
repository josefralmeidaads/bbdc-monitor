import { barsResponseSchema, type BarsResponse } from "@bbdc/contracts";
import { compareDecimal, DataTable, Delta, Section, type DataTableColumn } from "@bbdc/ui";
import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "../../auth.js";
import { directionOf, formatDayMonth, formatPrice, formatShares, formatSignedPct, formatTimeSeconds, formatTurnoverEstimate } from "../../format.js";

type ListSymbol = "BBDC3" | "BBDC3F";
type BarsQuote = NonNullable<BarsResponse["quote"]>;
interface AssetRow {
  symbol: ListSymbol;
  quote: BarsQuote;
}

const SYMBOLS: readonly ListSymbol[] = ["BBDC3", "BBDC3F"];
/** Mesmo ritmo do gráfico (2 s, ADR-0010): a lista e o cabeçalho mudam juntos. */
const LIST_MS = 2_000;

/** Só o resumo do dia (`quote`): 1 candle diário do pregão, sem histórico. */
async function fetchDay(symbol: ListSymbol, signal: AbortSignal): Promise<BarsQuote | null> {
  const response = await apiFetch(`/api/v1/bars?${new URLSearchParams({ symbol, timeframe: "1D", range: "1D" })}`, { signal });
  if (!response.ok) throw new Error(`GET /bars respondeu ${response.status}`);
  return barsResponseSchema.parse(await response.json()).quote;
}

const price = (key: "open" | "high" | "low", header: string): DataTableColumn<AssetRow> => ({
  key,
  header,
  align: "right",
  compare: (a, b) => compareDecimal(a.quote.session[key], b.quote.session[key]),
  cell: (r) => formatPrice(r.quote.session[key]),
});

/** Colunas na ordem da Lista de ativos do Home Broker (prints de 10/11/2026). */
const COLUMNS: ReadonlyArray<DataTableColumn<AssetRow>> = [
  { key: "symbol", header: "Ativo", rowHeader: true, firstDirection: "asc", compare: (a, b) => a.symbol.localeCompare(b.symbol), cell: (r) => r.symbol },
  { key: "last", header: "Preço", align: "right", compare: (a, b) => compareDecimal(a.quote.last, b.quote.last), cell: (r) => formatPrice(r.quote.last) },
  {
    key: "change",
    header: "Var. dia",
    align: "right",
    cell: (r) =>
      r.quote.changePct ? (
        <Delta direction={directionOf(r.quote.changePct)} stale={r.quote.lastTrade?.dataQuality === "DESATUALIZADO"}>
          {formatSignedPct(r.quote.changePct)}
        </Delta>
      ) : (
        "NÃO INFORMADO"
      ),
  },
  price("low", "Mínima"),
  price("high", "Máxima"),
  price("open", "Abertura"),
  { key: "previousClose", header: "Fech. anterior", align: "right", cell: (r) => (r.quote.previousClose ? formatPrice(r.quote.previousClose) : "NÃO INFORMADO") },
  { key: "turnover", header: "Vol. negociado", align: "right", cell: (r) => formatTurnoverEstimate(r.quote.session.turnoverEstimate) },
  { key: "volume", header: "Ações negociadas", align: "right", compare: (a, b) => compareDecimal(a.quote.session.volume, b.quote.session.volume), cell: (r) => formatShares(r.quote.session.volume) },
  {
    key: "deals",
    header: "Qtd. negociada",
    align: "right",
    // Negócios do pregão (MT5 `session_deals`), como a coluna da corretora (que escreve “8.151K” para 8.151 negócios).
    cell: (r) => (r.quote.session.deals ? formatShares(r.quote.session.deals) : "NÃO INFORMADO"),
  },
  {
    key: "time",
    header: "Data/hora",
    align: "right",
    cell: (r) => (r.quote.lastTrade ? `${formatDayMonth(r.quote.lastTrade.marketTimestamp)} ${formatTimeSeconds(r.quote.lastTrade.marketTimestamp)}` : "NÃO INFORMADO"),
  },
];

/**
 * Lista de ativos como a do Home Broker (pedido do investidor em 10/11/2026): lote padrão e fracionário lado a lado,
 * para conferir com a corretora número a número. Tudo vem do servidor (`quote` de `GET /bars`); a web só formata.
 */
export function AssetList() {
  const standard = useQuery({ queryKey: ["asset-list", "BBDC3"], queryFn: ({ signal }) => fetchDay("BBDC3", signal), refetchInterval: LIST_MS });
  const fractional = useQuery({ queryKey: ["asset-list", "BBDC3F"], queryFn: ({ signal }) => fetchDay("BBDC3F", signal), refetchInterval: LIST_MS });
  const rows = SYMBOLS.flatMap((symbol, i) => {
    const quote = [standard, fractional][i]!.data;
    return quote ? [{ symbol, quote }] : [];
  });
  if (rows.length === 0) return null;
  return (
    <Section id="lista-de-ativos" question="Como estão BBDC3 e BBDC3F hoje?">
      <DataTable caption="Lista de ativos: BBDC3 e BBDC3F no pregão" title="Lista de ativos" meta="Fonte: MT5 da corretora" rows={rows} columns={COLUMNS} rowKey={(r) => r.symbol} paginate={false} />
      <p className="mt-3 mb-0 max-w-[65ch] text-note text-ink-3">
        Vol. negociado é estimado (ações de cada minuto × fechamento do minuto), por isso o “≈”: a corretora mostra o valor oficial. Ações negociadas é exato
        (igual ao MT5). Qtd. negociada é o número de negócios do pregão, lido do MT5, como na corretora.
      </p>
    </Section>
  );
}
