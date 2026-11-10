import { barsResponseSchema, MAX_RANGE_FOR_TIMEFRAME, PLAN_SYMBOL, type BarDto, type BarsResponse, type BarTimeframeDto } from "@bbdc/contracts";
import { Button, Delta, EmptyState, ErrorState, Page, Seal, Section, Skeleton } from "@bbdc/ui";
import { useQuery } from "@tanstack/react-query";
import { ChartArea, ChartCandlestick, ChartLine, ChartNoAxesColumn, type LucideIcon } from "lucide-react";
import { lazy, Suspense, useId, useRef, useState, type KeyboardEvent } from "react";
import { directionOf, formatBrl, formatDayMonth, formatPrice, formatSignedPct, formatTime, formatVolume } from "../../format.js";
import { usePortfolio } from "../portfolio.js";
import type { ChartKind } from "./PriceChart.js";

// O canvas só carrega nesta tela (ADR-0011, budget do ticket 28).
const PriceChart = lazy(() => import("./PriceChart.js"));

const TIMEFRAMES: ReadonlyArray<{ value: BarTimeframeDto; label: string; word: string }> = [
  { value: "1m", label: "1 minuto", word: "1 min" },
  { value: "5m", label: "5 minutos", word: "5 min" },
  { value: "15m", label: "15 minutos", word: "15 min" },
  { value: "1h", label: "1 hora", word: "1 hora" },
  { value: "1D", label: "Diário", word: "1 dia" },
];
const KINDS: ReadonlyArray<{ value: ChartKind; label: string; word: string; icon: LucideIcon }> = [
  { value: "candle", label: "Candle", word: "candles", icon: ChartCandlestick },
  { value: "line", label: "Linha", word: "linha", icon: ChartLine },
  { value: "area", label: "Área", word: "área", icon: ChartArea },
  { value: "bar", label: "Barras", word: "barras OHLC", icon: ChartNoAxesColumn },
];

async function fetchBars(timeframe: BarTimeframeDto): Promise<BarsResponse> {
  // Como no Home Broker, não há seletor de período: cada tempo traz o máximo que cabe e o usuário arrasta para trás.
  const query = new URLSearchParams({ symbol: PLAN_SYMBOL, timeframe, range: MAX_RANGE_FOR_TIMEFRAME[timeframe] });
  const response = await fetch(`/api/v1/bars?${query}`, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`GET /bars respondeu ${response.status}`);
  return barsResponseSchema.parse(await response.json());
}

/** Horário da barra: dia no diário; hora quando é o mesmo dia da última barra; senão dia + hora. */
function barLabel(bar: BarDto, timeframe: BarTimeframeDto, lastDay: string): string {
  const day = formatDayMonth(bar.start);
  if (timeframe === "1D") return day;
  return day === lastDay ? formatTime(bar.start) : `${day} ${formatTime(bar.start)}`;
}

const chip =
  "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md border px-2.5 text-note transition-colors duration-(--motion-fast) focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const chipOff = "border-rule bg-sheet text-ink-2 hover:text-ink";
const chipOn = "border-ink-3 bg-sheet-2 text-ink";

function KindPicker({ value, onChange }: { value: ChartKind; onChange: (kind: ChartKind) => void }) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const move = (event: KeyboardEvent, index: number) => {
    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + KINDS.length) % KINDS.length;
    onChange(KINDS[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label="Tipo de gráfico" className="flex gap-1">
      {KINDS.map((k, i) => (
        <button
          key={k.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={value === k.value}
          aria-label={k.label}
          title={k.label}
          tabIndex={value === k.value ? 0 : -1}
          onClick={() => onChange(k.value)}
          onKeyDown={(e) => move(e, i)}
          className={`${chip} min-w-11 ${value === k.value ? chipOn : chipOff}`}
        >
          <k.icon aria-hidden size={18} strokeWidth={2} />
        </button>
      ))}
    </div>
  );
}

export function AssetPage() {
  const [timeframe, setTimeframe] = useState<BarTimeframeDto>("1m");
  const [kind, setKind] = useState<ChartKind>("candle");
  const [keepCostInView, setKeepCostInView] = useState(false);
  const [hovered, setHovered] = useState<BarDto | null>(null);
  const timeframeId = useId();

  // 30 s: o worker grava a barra corrente a cada 30 s (ADR-0011).
  const query = useQuery({ queryKey: ["bars", timeframe], queryFn: () => fetchBars(timeframe), refetchInterval: 30_000 });
  const portfolio = usePortfolio();
  const averageCost = portfolio.data?.holdings.find((h) => h.symbol === PLAN_SYMBOL)?.averageCost ?? null;

  const data = query.data;
  const bars = data?.bars ?? [];
  const last = bars.at(-1);
  const lastDay = last ? formatDayMonth(last.start) : "";
  const shown = hovered ?? last ?? null;
  const tf = TIMEFRAMES.find((t) => t.value === timeframe)!;
  const kindInfo = KINDS.find((k) => k.value === kind)!;
  const summary =
    last && bars[0]
      ? `Gráfico de ${kindInfo.word} de ${PLAN_SYMBOL}: ${bars.length} ${kind === "candle" ? "candles" : "barras"} de ${tf.word}, de ${barLabel(bars[0], timeframe, "")} a ${barLabel(last, timeframe, "")}; último R$ ${formatPrice(last.close)}. Os mesmos dados estão na tabela abaixo.`
      : "";

  return (
    <Page title="Ativo BBDC3">
      <Section id="grafico" question="Como o preço andou?" busy={query.isPending}>
        <div role="toolbar" aria-label={`Gráfico de ${PLAN_SYMBOL}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-t-md border border-b-0 border-rule bg-sheet px-3 py-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="font-semibold text-ink">{PLAN_SYMBOL}</span>
            {data?.quote && (
              <>
                <span className="text-answer font-semibold text-ink tabular-nums">{formatPrice(data.quote.last)}</span>
                {data.quote.changePct && (
                  <span className="text-note font-semibold tabular-nums">
                    <Delta direction={directionOf(data.quote.changePct)}>{formatSignedPct(data.quote.changePct)}</Delta>
                  </span>
                )}
              </>
            )}
            {shown && (
              <span data-testid="ohlcv" className="flex flex-wrap gap-x-2.5 text-detail text-ink-3 tabular-nums">
                <span className="text-ink-2">{hovered ? barLabel(shown, timeframe, lastDay) : "Último"}</span>
                <span>Abr <b className="font-semibold text-ink-2">{formatPrice(shown.open)}</b></span>
                <span>Máx <b className="font-semibold text-ink-2">{formatPrice(shown.high)}</b></span>
                <span>Mín <b className="font-semibold text-ink-2">{formatPrice(shown.low)}</b></span>
                <span>Fch <b className="font-semibold text-ink-2">{formatPrice(shown.close)}</b></span>
                <span>Vol <b className="font-semibold text-ink-2">{formatVolume(shown.volume)}</b></span>
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <KindPicker value={kind} onChange={setKind} />
            {averageCost && (
              <button type="button" aria-pressed={keepCostInView} onClick={() => setKeepCostInView((v) => !v)} className={`${chip} ${keepCostInView ? chipOn : chipOff}`}>
                <span aria-hidden className="inline-block w-3 border-t-2 border-dashed border-link" />
                Custo médio {formatBrl(averageCost)}
              </button>
            )}
            <label htmlFor={timeframeId} className="sr-only">
              Tempo do candle
            </label>
            <select
              id={timeframeId}
              value={timeframe}
              onChange={(e) => {
                setHovered(null);
                setTimeframe(e.target.value as BarTimeframeDto);
              }}
              className="min-h-11 rounded-md border border-rule bg-sheet-2 px-2.5 text-note text-ink"
            >
              {TIMEFRAMES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-hidden rounded-b-md border border-rule bg-sheet">
          {query.isPending && (
            <p className="m-0 p-4">
              <span className="sr-only">Carregando o gráfico…</span>
              <Skeleton chars={24} />
            </p>
          )}
          {query.isError && (
            <div className="p-4">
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
            </div>
          )}
          {data && bars.length === 0 && (
            <div className="p-4">
              <EmptyState title="Ainda sem candles do MetaTrader 5.">
                Os candles aparecem quando o MetaTrader 5 está aberto e o <code>pnpm dev</code> roda durante o pregão: o app guarda o histórico a
                partir daí. Nenhum candle é estimado ou inventado.
              </EmptyState>
            </div>
          )}
          {data && bars.length > 0 && (
            <div role="img" aria-label={summary} className="h-[min(64vh,560px)] min-h-80 w-full">
              <Suspense fallback={<Skeleton chars={24} />}>
                <PriceChart bars={bars} kind={kind} averageCost={averageCost} keepCostInView={keepCostInView} onHover={setHovered} />
              </Suspense>
            </div>
          )}
        </div>

        {data && bars.length > 0 && (
          <>
            <p className="mt-2 mb-0 flex flex-wrap items-center gap-x-2 gap-y-1 text-detail text-ink-3">
              {data.source && <Seal>MT5 · corretora</Seal>}
              {data.lastBarAt && (
                <span>
                  último candle {formatDayMonth(data.lastBarAt)} {formatTime(data.lastBarAt)}
                </span>
              )}
              <span>
                · arraste para ver mais · gráfico{" "}
                <a className="text-link underline underline-offset-2" href="https://www.tradingview.com/" rel="noopener noreferrer" target="_blank">
                  TradingView Lightweight Charts
                </a>
              </span>
            </p>

            <details className="mt-4">
              <summary className="min-h-11 cursor-pointer py-2 text-link">Como ler este gráfico</summary>
              <ul aria-label="Como ler o gráfico" className="mt-1 mb-0 grid list-none gap-2 p-0 text-note text-ink-2 sm:grid-cols-2">
                <li className="flex items-start gap-2">
                  <span aria-hidden className="mt-1 inline-block h-3 w-2 shrink-0 bg-chart-up" />
                  <span>
                    <strong className="text-ink">Candle verde ▲</strong>: no período, o preço fechou acima da abertura.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden className="mt-1 inline-block h-3 w-2 shrink-0 bg-chart-down" />
                  <span>
                    <strong className="text-ink">Candle vermelho ▼</strong>: fechou abaixo da abertura. Os traços finos são a máxima e a mínima.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden className="mt-2 inline-block w-4 shrink-0 border-t-2 border-dashed border-link" />
                  <span>
                    <strong className="text-ink">Linha tracejada azul</strong>: seu custo médio{averageCost ? ` ${formatBrl(averageCost)}` : ""}. Acima
                    dela, a posição está no lucro. O botão “Custo médio” traz a linha para a tela.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden className="mt-1 inline-block h-3 w-2 shrink-0 bg-ink-3 opacity-60" />
                  <span>
                    <strong className="text-ink">Barras de baixo</strong>: quantas ações foram negociadas em cada candle (volume).
                  </span>
                </li>
              </ul>
            </details>

            <details className="mt-1">
              <summary className="min-h-11 cursor-pointer py-2 text-link">Ver os dados em tabela</summary>
              <div className="max-h-96 overflow-auto">
                <table className="w-full border-collapse text-note tabular-nums">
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
                        <th scope="row" className="py-1 pr-3 text-left font-normal">{barLabel(b, timeframe, lastDay)}</th>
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
