import {
  barsResponseSchema,
  barRangeSchema,
  MAX_RANGE_FOR_TIMEFRAME,
  PLAN_SYMBOL,
  type BarDto,
  type BarRangeDto,
  type BarsResponse,
  type BarTimeframeDto,
} from "@bbdc/contracts";
import { Button, EmptyState, ErrorState, Page, Seal, Section, Skeleton } from "@bbdc/ui";
import { useQuery } from "@tanstack/react-query";
import { ChartArea, ChartCandlestick, ChartLine, ChartNoAxesColumn, type LucideIcon } from "lucide-react";
import { lazy, Suspense, useId, useState } from "react";
import { formatBrl, formatDayMonth, formatPrice, formatTime, formatVolume } from "../../format.js";
import { usePortfolio } from "../portfolio.js";
import type { ChartKind } from "./PriceChart.js";

// O canvas (~45 KB) só carrega nesta tela (ADR-0011, budget do ticket 28).
const PriceChart = lazy(() => import("./PriceChart.js"));

const TIMEFRAMES: ReadonlyArray<{ value: BarTimeframeDto; label: string; word: string }> = [
  { value: "1m", label: "1 min", word: "1 min" },
  { value: "5m", label: "5 min", word: "5 min" },
  { value: "15m", label: "15 min", word: "15 min" },
  { value: "1h", label: "1 hora", word: "1 hora" },
  { value: "1D", label: "Diário", word: "1 dia" },
];
const RANGE_LABEL: Record<BarRangeDto, string> = { "1D": "Último pregão", "5D": "5 dias", "1M": "1 mês", "3M": "3 meses", "6M": "6 meses" };
const KINDS: ReadonlyArray<{ value: ChartKind; label: string; word: string; icon: LucideIcon }> = [
  { value: "candle", label: "Candle", word: "candles", icon: ChartCandlestick },
  { value: "line", label: "Linha", word: "linha", icon: ChartLine },
  { value: "area", label: "Área", word: "área", icon: ChartArea },
  { value: "bar", label: "Barras", word: "barras OHLC", icon: ChartNoAxesColumn },
];

const rangesFor = (timeframe: BarTimeframeDto): BarRangeDto[] => {
  const all = barRangeSchema.options;
  return all.slice(0, all.indexOf(MAX_RANGE_FOR_TIMEFRAME[timeframe]) + 1);
};

async function fetchBars(timeframe: BarTimeframeDto, range: BarRangeDto): Promise<BarsResponse> {
  const query = new URLSearchParams({ symbol: PLAN_SYMBOL, timeframe, range });
  const response = await fetch(`/api/v1/bars?${query}`, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`GET /bars respondeu ${response.status}`);
  return barsResponseSchema.parse(await response.json());
}

/** Horário da barra: só a hora no intradiário de um dia; dia + hora quando há vários pregões. */
const barLabel = (bar: BarDto, timeframe: BarTimeframeDto, range: BarRangeDto) =>
  timeframe === "1D" ? formatDayMonth(bar.start) : range === "1D" ? formatTime(bar.start) : `${formatDayMonth(bar.start)} ${formatTime(bar.start)}`;

export function AssetPage() {
  const [timeframe, setTimeframe] = useState<BarTimeframeDto>("5m");
  const [range, setRange] = useState<BarRangeDto>("1D");
  const [kind, setKind] = useState<ChartKind>("candle");
  const [keepCostInView, setKeepCostInView] = useState(true);
  const [hovered, setHovered] = useState<BarDto | null>(null);
  const ids = { timeframe: useId(), range: useId(), cost: useId() };

  // 30 s: o worker grava a barra corrente a cada 30 s (ADR-0011).
  const query = useQuery({ queryKey: ["bars", timeframe, range], queryFn: () => fetchBars(timeframe, range), refetchInterval: 30_000 });
  const portfolio = usePortfolio();
  const averageCost = portfolio.data?.holdings.find((h) => h.symbol === PLAN_SYMBOL)?.averageCost ?? null;

  const changeTimeframe = (next: BarTimeframeDto) => {
    setTimeframe(next);
    const allowed = rangesFor(next);
    if (!allowed.includes(range)) setRange(allowed.at(-1) ?? "1D");
  };

  const data = query.data;
  const bars = data?.bars ?? [];
  const shown = hovered ?? bars.at(-1) ?? null;
  const tf = TIMEFRAMES.find((t) => t.value === timeframe)!;
  const kindInfo = KINDS.find((k) => k.value === kind)!;
  const last = bars.at(-1);
  const summary =
    last && bars[0]
      ? `Gráfico de ${kindInfo.word} de ${PLAN_SYMBOL}: ${bars.length} ${kind === "candle" ? "candles" : "barras"} de ${tf.word}, de ${barLabel(bars[0], timeframe, range)} a ${barLabel(last, timeframe, range)}; último R$ ${formatPrice(last.close)}. Os mesmos dados estão na tabela abaixo.`
      : "";

  return (
    <Page title="Ativo BBDC3">
      <Section id="grafico" question="Como o preço andou?" busy={query.isPending}>
        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <label className="flex flex-col gap-1 text-note text-ink-2" htmlFor={ids.timeframe}>
            Tempo do candle
            <select
              id={ids.timeframe}
              className="min-h-11 rounded-md border border-rule-strong bg-sheet px-3 text-body text-ink"
              value={timeframe}
              onChange={(e) => changeTimeframe(e.target.value as BarTimeframeDto)}
            >
              {TIMEFRAMES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 text-note text-ink-2" htmlFor={ids.range}>
            Período
            <select
              id={ids.range}
              className="min-h-11 rounded-md border border-rule-strong bg-sheet px-3 text-body text-ink"
              value={range}
              onChange={(e) => setRange(e.target.value as BarRangeDto)}
            >
              {rangesFor(timeframe).map((r) => (
                <option key={r} value={r}>
                  {RANGE_LABEL[r]}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="m-0 flex flex-col gap-1 border-0 p-0">
            <legend className="mb-1 p-0 text-note text-ink-2">Tipo de gráfico</legend>
            <div className="flex flex-wrap gap-1">
              {KINDS.map((k) => (
                <label
                  key={k.value}
                  className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-md border border-rule-strong px-3 text-ink-2 has-checked:border-ink has-checked:bg-sheet-2 has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-focus"
                >
                  <input type="radio" name="chart-kind" className="sr-only" value={k.value} checked={kind === k.value} onChange={() => setKind(k.value)} />
                  <k.icon aria-hidden size={18} strokeWidth={2} />
                  {k.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        {query.isPending && (
          <p className="mt-4 mb-0">
            <span className="sr-only">Carregando o gráfico…</span>
            <Skeleton chars={24} />
          </p>
        )}
        {query.isError && (
          <ErrorState
            title="O gráfico não carregou."
            action={
              <Button onClick={() => void query.refetch()} disabled={query.isFetching}>
                {query.isFetching ? "Tentando…" : "Tentar de novo"}
              </Button>
            }
          >
            Nenhum candle é mostrado sem resposta da API. Confira se o <code>pnpm dev</code> está rodando.
          </ErrorState>
        )}
        {data && bars.length === 0 && (
          <EmptyState title="Ainda sem candles do MetaTrader 5.">
            Os candles aparecem quando o MetaTrader 5 está aberto e o <code>pnpm dev</code> roda durante o pregão: o app guarda o histórico
            a partir daí. Nenhum candle é estimado ou inventado.
          </EmptyState>
        )}

        {data && shown && (
          <>
            <p data-testid="ohlcv" className="mt-4 mb-2 flex flex-wrap gap-x-3 gap-y-1 text-note text-ink-2" aria-live="off">
              <span className="font-semibold text-ink">{hovered ? barLabel(shown, timeframe, range) : "Último candle"}</span>
              <span>Abr {formatPrice(shown.open)}</span>
              <span>Máx {formatPrice(shown.high)}</span>
              <span>Mín {formatPrice(shown.low)}</span>
              <span>Fch {formatPrice(shown.close)}</span>
              <span>Vol {formatVolume(shown.volume)}</span>
            </p>
            <div role="img" aria-label={summary} className="h-80 w-full overflow-hidden rounded-md border border-rule sm:h-[28rem]">
              <Suspense fallback={<Skeleton chars={24} />}>
                <PriceChart bars={bars} kind={kind} averageCost={averageCost} keepCostInView={keepCostInView} onHover={setHovered} />
              </Suspense>
            </div>
            <p className="mt-2 mb-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-note text-ink-3">
              {data.source && <Seal>MT5 · corretora</Seal>}
              {data.lastBarAt && <span>último candle gravado {formatDayMonth(data.lastBarAt)} {formatTime(data.lastBarAt)}</span>}
              <span>
                · gráfico{" "}
                <a className="text-link" href="https://www.tradingview.com/" rel="noopener noreferrer" target="_blank">
                  TradingView Lightweight Charts
                </a>
              </span>
            </p>

            <ul aria-label="Como ler o gráfico" className="mt-4 mb-0 grid list-none gap-2 p-0 text-note text-ink-2 sm:grid-cols-2">
              <li className="flex items-start gap-2">
                <span aria-hidden className="mt-1 inline-block h-3 w-2 shrink-0 bg-gain" />
                <span>
                  <strong className="text-ink">Candle cheio (verde)</strong>: no período, o preço fechou acima da abertura.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span aria-hidden className="mt-1 inline-block h-3 w-2 shrink-0 border border-loss" />
                <span>
                  <strong className="text-ink">Candle vazado (vermelho)</strong>: fechou abaixo da abertura. Os traços finos mostram a máxima e a
                  mínima.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span aria-hidden className="mt-2 inline-block w-4 shrink-0 border-t-2 border-dashed border-link" />
                <span>
                  {averageCost ? (
                    <>
                      <strong className="text-ink">Seu custo médio {formatBrl(averageCost)}</strong> (linha tracejada): acima dela, a posição está no
                      lucro.
                    </>
                  ) : (
                    "Linha tracejada: seu custo médio, quando a carteira carregar."
                  )}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span aria-hidden className="mt-1 inline-block h-3 w-2 shrink-0 bg-ink-3 opacity-60" />
                <span>
                  <strong className="text-ink">Barras de baixo</strong>: quantas ações foram negociadas em cada candle (volume).
                </span>
              </li>
            </ul>
            <label className="mt-3 flex min-h-11 items-center gap-2 text-note text-ink-2" htmlFor={ids.cost}>
              <input id={ids.cost} type="checkbox" className="size-4" checked={keepCostInView} onChange={(e) => setKeepCostInView(e.target.checked)} />
              Manter meu custo médio sempre visível no gráfico
            </label>

            <details className="mt-3">
              <summary className="min-h-11 cursor-pointer py-2 text-link">Ver os dados em tabela</summary>
              <div className="max-h-96 overflow-auto">
                <table className="w-full border-collapse text-note">
                  <caption className="sr-only">
                    Candles de {tf.word} de {PLAN_SYMBOL}, do mais recente ao mais antigo
                  </caption>
                  <thead>
                    <tr className="text-left text-ink-2">
                      <th scope="col" className="py-1 pr-3">Horário</th>
                      <th scope="col" className="py-1 pr-3 text-right">Abertura</th>
                      <th scope="col" className="py-1 pr-3 text-right">Máxima</th>
                      <th scope="col" className="py-1 pr-3 text-right">Mínima</th>
                      <th scope="col" className="py-1 pr-3 text-right">Fechamento</th>
                      <th scope="col" className="py-1 text-right">Volume</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...bars].reverse().map((b) => (
                      <tr key={b.start} className="border-t border-rule">
                        <th scope="row" className="py-1 pr-3 text-left font-normal">{barLabel(b, timeframe, range)}</th>
                        <td className="py-1 pr-3 text-right">{formatPrice(b.open)}</td>
                        <td className="py-1 pr-3 text-right">{formatPrice(b.high)}</td>
                        <td className="py-1 pr-3 text-right">{formatPrice(b.low)}</td>
                        <td className="py-1 pr-3 text-right">{formatPrice(b.close)}</td>
                        <td className="py-1 text-right">{formatVolume(b.volume)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </Section>
    </Page>
  );
}
