import { barsResponseSchema, MAX_RANGE_FOR_TIMEFRAME, PLAN_SYMBOL, type BarDto, type BarsQuery, type BarsResponse, type BarTimeframeDto } from "@bbdc/contracts";
import { Badge, Button, compareDecimal, DataTable, Delta, EmptyState, ErrorState, Page, Seal, Section, Skeleton, StatItem, StatList, type BadgeTone, type DataTableColumn } from "@bbdc/ui";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChartArea, ChartCandlestick, ChartLine, ChartNoAxesColumn, Minus, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { lazy, memo, Suspense, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useLocation } from "react-router";
import { directionOf, formatBrl, formatDayMonth, formatPrice, formatSessionDayMonth, formatShares, formatSignedBrl, formatSignedPct, formatTime, formatTimeSeconds, formatTurnoverEstimate, formatVolume, saoPauloSessionDate } from "../../format.js";
import { createHoverStore, useHoveredBar, type HoverStore } from "./hover-store.js";
import { bodyTrend, shownBar } from "./candle-trend.js";
import { AssetList } from "./AssetList.js";
import { AssetLogo } from "../../AssetLogo.js";
import { ASSET_TABLE_ID } from "../../navigation.js";
import { apiFetch } from "../../auth.js";
import { ConnectionLagNotice, LiveAge } from "../../live-status.js";
import { QualityText, usePortfolio } from "../portfolio.js";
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
type ChartSymbol = BarsQuery["symbol"];
/** Ticket 35: o fracionário é outra série, nunca misturada ao lote padrão (ADR-0006 §4). */
const SYMBOLS: ReadonlyArray<{ value: ChartSymbol; market: string }> = [
  { value: PLAN_SYMBOL, market: "lote padrão" },
  { value: "BBDC3F", market: "fracionário" },
];
const KINDS: ReadonlyArray<{ value: ChartKind; label: string; word: string; icon: LucideIcon }> = [
  { value: "candle", label: "Candle", word: "candles", icon: ChartCandlestick },
  { value: "line", label: "Linha", word: "linha", icon: ChartLine },
  { value: "area", label: "Área", word: "área", icon: ChartArea },
  { value: "bar", label: "Barras", word: "barras OHLC", icon: ChartNoAxesColumn },
];

async function fetchBars(symbol: ChartSymbol, timeframe: BarTimeframeDto, since: string | undefined, signal: AbortSignal): Promise<BarsResponse> {
  // Como no Home Broker, não há seletor de período: cada tempo traz o máximo que cabe e o usuário arrasta para trás.
  const query = new URLSearchParams({ symbol, timeframe, range: MAX_RANGE_FOR_TIMEFRAME[timeframe] });
  if (since) query.set("since", since);
  // `signal`: o React Query cancela a busca que ficou velha (troca de tempo, saída da tela).
  const response = await apiFetch(`/api/v1/bars?${query}`, { signal });
  if (!response.ok) throw new Error(`GET /bars respondeu ${response.status}`);
  return barsResponseSchema.parse(await response.json());
}

/** Mesmo ritmo do worker e da ponte MT5 (ADR-0010; 2 s desde 10/11/2026): só o candle corrente; o histórico inteiro a cada 5 min. */
const LIVE_MS = 2_000;
const FULL_MS = 5 * 60_000;

/** Emenda o incremento: candles antigos ficam, o corrente (e os novos) vêm do servidor; cabeçalho e posição também. */
function mergeBars(current: BarsResponse, increment: BarsResponse, since: string): BarsResponse {
  const fresh = increment.bars.filter((b) => b.start >= since);
  if (fresh.length === 0) return { ...current, quote: increment.quote ?? current.quote, position: increment.position, servedAt: increment.servedAt };
  return { ...increment, bars: [...current.bars.filter((b) => b.start < since), ...fresh], range: current.range };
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

interface ChipOption<T extends string> {
  value: T;
  /** Nome acessível (contém o texto visível, WCAG 2.5.3). */
  label: string;
  content: ReactNode;
}

interface ChipRadiosProps<T extends string> {
  name: string;
  options: ReadonlyArray<ChipOption<T>>;
  value: T;
  onChange: (value: T) => void;
  /** Chip quadrado só com ícone (tipo de gráfico). */
  iconOnly?: boolean;
}

/** Botões-rádio em chip com as setas do teclado (padrão ARIA radiogroup): tipo de gráfico e mercado. */
function ChipRadios<T extends string>({ name, options, value, onChange, iconOnly = false }: ChipRadiosProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);
  const move = (event: KeyboardEvent, index: number) => {
    const delta = event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : event.key === "ArrowLeft" || event.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (index + delta + options.length) % options.length;
    onChange(options[next]!.value);
    refs.current[next]?.focus();
  };
  return (
    <div role="radiogroup" aria-label={name} className="flex gap-1">
      {options.map((o, i) => (
        <button
          key={o.value}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          aria-label={o.label}
          title={o.label}
          tabIndex={value === o.value ? 0 : -1}
          onClick={() => onChange(o.value)}
          onKeyDown={(e) => move(e, i)}
          className={`${chip} ${iconOnly ? "min-w-11" : "font-semibold"} ${value === o.value ? chipOn : chipOff}`}
        >
          {o.content}
        </button>
      ))}
    </div>
  );
}

const KIND_OPTIONS: ReadonlyArray<ChipOption<ChartKind>> = KINDS.map((k) => ({ value: k.value, label: k.label, content: <k.icon aria-hidden size={18} strokeWidth={2} /> }));
const SYMBOL_OPTIONS: ReadonlyArray<ChipOption<ChartSymbol>> = SYMBOLS.map((s) => ({ value: s.value, label: `${s.value}, ${s.market}`, content: s.value }));

type BarsQuote = NonNullable<BarsResponse["quote"]>;

/** Pregão encerrado (qualidade “último fechamento”): o último preço já é o fechamento do dia. Antes disso, é o preço atual. */
/**
 * Palavra do último preço do dia: “Fch” depois do leilão; “Atual” só com o negócio dentro da tolerância (ATRASADO ou
 * verificado); senão “Últ” — dado velho ou sem negócio nunca é chamado de atual (missão Trust, 11/11/2026).
 */
const closeWord = (quote: BarsQuote): "Fch" | "Atual" | "Últ" => {
  const quality = quote.lastTrade?.dataQuality;
  if (quality === "ULTIMO_FECHAMENTO") return "Fch";
  return quality === "ATRASADO" || quality === "AO_VIVO_VERIFICADO" ? "Atual" : "Últ";
};
const CLOSE_LABEL = { Fch: "Fechamento", Atual: "Preço atual", Últ: "Último preço" } as const;

/** Linha do **dia** (ticket 40), na ordem e com os valores da Lista de ativos da corretora; não muda com o mouse. */
function DayReadout({ quote }: { quote: BarsQuote }) {
  const { session } = quote;
  return (
    <span data-testid="ohlcv-day" className="flex flex-wrap gap-x-2.5 text-detail text-ink-3 tabular-nums">
      <span className="text-ink-2">Dia {formatSessionDayMonth(session.date)}</span>
      {quote.previousClose && (
        <span>
          Fech. ant. <b className="font-semibold text-ink-2">{formatPrice(quote.previousClose)}</b>
        </span>
      )}
      <span>Abr <b className="font-semibold text-ink-2">{formatPrice(session.open)}</b></span>
      <span>Máx <b className="font-semibold text-ink-2">{formatPrice(session.high)}</b></span>
      <span>Mín <b className="font-semibold text-ink-2">{formatPrice(session.low)}</b></span>
      <span>
        {closeWord(quote)} <b className="font-semibold text-ink-2">{formatPrice(session.close)}</b>
      </span>
      {/* Em reais, como o “Vol. Negociado” da Lista de ativos da corretora (o Vol do candle é em ações, como o Home Broker). */}
      <span>Vol. negociado <b className="font-semibold text-ink-2">{formatTurnoverEstimate(session.turnoverEstimate)}</b></span>
      {/* Negócios do pregão (MT5 `session_deals`): a “Qtd. Negociada” da Lista de ativos da corretora (8.151 em 10/11). */}
      {session.deals && <span>Negócios <b className="font-semibold text-ink-2">{formatShares(session.deals)}</b></span>}
    </span>
  );
}

/** Valores do candle na cor da direção dele, como o Home Broker (alta verde, queda vermelha, doji neutro). */
const CANDLE_VALUE_TONE: Record<CandleTrend, string> = { up: "text-gain", down: "text-loss", flat: "text-ink-2" };

/**
 * Linha do **candle**, igual ao cabeçalho do Home Broker (decisão do investidor, 10/11/2026; só ela re-renderiza no
 * hover): em branco (“Abr – …”) até o mouse passar num candle, que **fica** ao sair do gráfico; sem horário visível,
 * como a corretora (o horário fica só para leitor de tela). Lido da série atual (`shownBar`), que atualiza a cada 2 s.
 */
const CandleReadout = memo(function CandleReadout({ hover, bars, timeframe }: { hover: HoverStore; bars: readonly BarDto[]; timeframe: BarTimeframeDto }) {
  const shown = shownBar(bars, useHoveredBar(hover));
  const last = bars.at(-1);
  const tone = shown ? CANDLE_VALUE_TONE[bodyTrend(shown)] : "text-ink-2";
  const value = (text: string | undefined) => <b className={`font-semibold ${tone}`}>{text ?? "–"}</b>;
  return (
    <span data-testid="ohlcv" className="flex flex-wrap gap-x-2.5 text-detail text-ink-3 tabular-nums">
      <span className="sr-only">{shown ? `Candle ${barLabel(shown, timeframe, last ? formatDayMonth(last.start) : "")}:` : "Nenhum candle marcado:"}</span>
      <span>Abr {value(shown && formatPrice(shown.open))}</span>
      <span>Máx {value(shown && formatPrice(shown.high))}</span>
      <span>Mín {value(shown && formatPrice(shown.low))}</span>
      <span>Fch {value(shown && formatPrice(shown.close))}</span>
      <span>Vol {value(shown && formatVolume(shown.volume))}</span>
    </span>
  );
});

type CandleTrend = "up" | "down" | "flat";
const TREND_ORDER: Record<CandleTrend, number> = { down: 0, flat: 1, up: 2 };
// Ícone Lucide + palavra (DESIGN.md: nada de glifo Unicode como ícone); a cor só reforça.
const TREND_BADGE: Record<CandleTrend, { tone: BadgeTone; text: string; icon: LucideIcon }> = {
  up: { tone: "gain", text: "Alta", icon: TrendingUp },
  down: { tone: "loss", text: "Queda", icon: TrendingDown },
  flat: { tone: "neutral", text: "Estável", icon: Minus },
};
function TrendBadge({ trend }: { trend: CandleTrend }) {
  const { tone, text, icon: Icon } = TREND_BADGE[trend];
  return (
    <Badge tone={tone}>
      <Icon aria-hidden size={14} strokeWidth={2.25} />
      {text}
    </Badge>
  );
}
/** Fechou acima, abaixo ou igual à abertura (comparação de string decimal, sem float). */
function trendOf(bar: BarDto): CandleTrend {
  const c = compareDecimal(bar.close, bar.open);
  return c > 0 ? "up" : c < 0 ? "down" : "flat";
}

function barColumns(timeframe: BarTimeframeDto, lastDay: string): Array<DataTableColumn<BarDto>> {
  const price = (key: "open" | "high" | "low" | "close", header: string): DataTableColumn<BarDto> => ({
    key,
    header,
    align: "right",
    compare: (a, b) => compareDecimal(a[key], b[key]),
    cell: (b) => formatPrice(b[key]),
  });
  return [
    { key: "start", header: "Horário", rowHeader: true, compare: (a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0), cell: (b) => barLabel(b, timeframe, lastDay) },
    {
      key: "trend",
      header: "Candle",
      compare: (a, b) => TREND_ORDER[trendOf(a)] - TREND_ORDER[trendOf(b)],
      cell: (b) => <TrendBadge trend={trendOf(b)} />,
    },
    price("open", "Abertura"),
    price("high", "Máxima"),
    price("low", "Mínima"),
    price("close", "Fechamento"),
    { key: "volume", header: "Volume", align: "right", compare: (a, b) => compareDecimal(a.volume, b.volume), cell: (b) => formatVolume(b.volume) },
  ];
}

/** Tabela alternativa (leitor de tela, teclado, conferência): montada só quando aberta; 20 por página. */
// `#tabela` (botão “Detalhes” da Posição, ticket 36): já abre a tabela e rola até ela.
function BarsTable({ bars, symbol, timeframe, word }: { bars: readonly BarDto[]; symbol: ChartSymbol; timeframe: BarTimeframeDto; word: string }) {
  const { hash } = useLocation();
  const [open, setOpen] = useState(hash === `#${ASSET_TABLE_ID}`);
  const ref = useRef<HTMLDetailsElement>(null);
  const scrolled = useRef(false);
  useEffect(() => {
    if (hash !== `#${ASSET_TABLE_ID}` || scrolled.current) return;
    scrolled.current = true;
    ref.current?.scrollIntoView({ block: "start" });
  }, [hash]);
  const lastDay = bars.length ? formatDayMonth(bars.at(-1)!.start) : "";
  const columns = useMemo(() => barColumns(timeframe, lastDay), [timeframe, lastDay]);
  return (
    <details id={ASSET_TABLE_ID} ref={ref} open={open} className="mt-1 scroll-mt-20" onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-2 text-link">Ver os dados em tabela</summary>
      {open && (
        <div className="mt-2">
          <DataTable
            key={`${symbol}:${timeframe}`}
            caption={`Candles de ${word} de ${symbol}`}
            title={
              <span className="inline-flex items-center gap-2">
                <AssetLogo symbol={symbol} size={18} />
                Candles de {word} · {symbol}
              </span>
            }
            meta="MT5 · corretora"
            rows={bars}
            columns={columns}
            rowKey={(b) => b.start}
            noun="candles"
            defaultSort={{ key: "start", direction: "desc" }}
          />
        </div>
      )}
    </details>
  );
}

export function AssetPage() {
  const [symbol, setSymbol] = useState<ChartSymbol>(PLAN_SYMBOL);
  const [timeframe, setTimeframe] = useState<BarTimeframeDto>("1m");
  const [kind, setKind] = useState<ChartKind>("candle");
  const [showCost, setShowCost] = useState(true);
  const [hover] = useState(createHoverStore);
  const timeframeId = useId();

  // Histórico inteiro a cada 5 min; o candle corrente vem pelo incremento de 2 s abaixo (ADR-0010/0011).
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["bars", symbol, timeframe], queryFn: ({ signal }) => fetchBars(symbol, timeframe, undefined, signal), refetchInterval: FULL_MS });
  const since = query.data?.bars.at(-1)?.start;
  useQuery({
    queryKey: ["bars", symbol, timeframe, "live"],
    enabled: since !== undefined,
    refetchInterval: LIVE_MS,
    queryFn: async ({ signal }) => {
      const increment = await fetchBars(symbol, timeframe, since, signal);
      queryClient.setQueryData<BarsResponse>(["bars", symbol, timeframe], (current) => (current && since ? mergeBars(current, increment, since) : current));
      return increment.servedAt;
    },
  });
  // Só o custo médio: a carteira chega a cada 2 s, mas a tela só re-renderiza quando ele muda.
  const averageCost = usePortfolio((p) => p.holdings.find((h) => h.symbol === PLAN_SYMBOL)?.averageCost ?? null).data ?? null;

  const data = query.data;
  const bars = data?.bars ?? [];
  const last = bars.at(-1);
  const timeframeInfo = TIMEFRAMES.find((t) => t.value === timeframe)!;
  const kindInfo = KINDS.find((k) => k.value === kind)!;
  const symbolInfo = SYMBOLS.find((s) => s.value === symbol)!;
  const position = data?.position ?? null;
  // P2 (missão de consolidação, 11/11/2026): resultado de um pregão que não é o de hoje leva a data (“40 C · 10/11”).
  // Pregão da própria posição (lote padrão), nunca o do resumo do gráfico: no BBDC3F o fracionário pode já ter negociado hoje
  // enquanto o BBDC3 ainda não (11/11: 10:02 × 10:08) — e o chip seguiria sem a data (revisão de 12/11/2026).
  const positionSession = position && position.sessionDate !== saoPauloSessionDate(new Date().toISOString()) ? formatSessionDayMonth(position.sessionDate) : null;
  const summary = useMemo(() => {
    const first = bars[0];
    if (!last || !first) return "";
    const day = position
      ? ` Sua posição: ${position.quantity} ações; resultado ${positionSession ? `do pregão de ${positionSession}` : "do dia"} ${formatSignedBrl(position.dayResult)} (${formatSignedPct(position.dayPct)}) contra a referência do dia R$ ${formatPrice(position.reference)} (fechamento anterior; compras e vendas de hoje pelo preço pago).`
      : "";
    return `Gráfico de ${kindInfo.word} de ${symbol} (${symbolInfo.market}): ${bars.length} ${kind === "candle" ? "candles" : "barras"} de ${timeframeInfo.word}, de ${barLabel(first, timeframe, "")} a ${barLabel(last, timeframe, "")}; último R$ ${formatPrice(last.close)}.${day} Os mesmos dados estão na tabela abaixo.`;
  }, [bars, last, position, positionSession, kind, kindInfo.word, timeframeInfo.word, timeframe, symbol, symbolInfo.market]);

  return (
    <Page title="Ativo BBDC3">
      <ConnectionLagNotice queryKey={["bars", symbol, timeframe]} />
      <Section id="grafico" question="Como o preço andou?" busy={query.isPending}>
        <div role="toolbar" aria-label={`Gráfico de ${symbol}`} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-t-md border border-b-0 border-rule bg-sheet px-3 py-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="inline-flex items-center gap-2 self-center font-semibold text-ink">
              <AssetLogo symbol={symbol} />
              {symbol}
              {/* Qual mercado está na tela (ticket 35): o fracionário nunca se passa pelo lote padrão. */}
              <span data-testid="market" className="text-detail font-normal text-ink-3">
                {symbolInfo.market}
              </span>
            </span>
            {data?.quote && (
              <>
                <span className="text-answer font-semibold text-ink tabular-nums">{formatPrice(data.quote.last)}</span>
                {data.quote.changePct && (
                  <span className="text-note font-semibold tabular-nums">
                    <Delta direction={directionOf(data.quote.changePct)} stale={data.quote.lastTrade?.dataQuality === "DESATUALIZADO"}>
                      {formatSignedPct(data.quote.changePct)}
                    </Delta>
                  </span>
                )}
                {data.quote.lastTrade && (
                  // Procedência do preço (spec 040): horário do negócio, idade e qualidade — consulta de 2 s não é negócio novo.
                  <span data-testid="quote-provenance" className="text-detail text-ink-3 tabular-nums">
                    negócio {formatTimeSeconds(data.quote.lastTrade.marketTimestamp)} ·{" "}
                    <LiveAge serverAgeSeconds={data.quote.lastTrade.quoteAgeSeconds} queryKey={["bars", symbol, timeframe]} /> ·{" "}
                    <QualityText quality={data.quote.lastTrade.dataQuality} />
                  </span>
                )}
              </>
            )}
            {data?.quote && <DayReadout quote={data.quote} />}
            <CandleReadout hover={hover} bars={bars} timeframe={timeframe} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ChipRadios
              name="Mercado"
              options={SYMBOL_OPTIONS}
              value={symbol}
              onChange={(next) => {
                hover.set(null);
                setSymbol(next);
              }}
            />
            <ChipRadios name="Tipo de gráfico" options={KIND_OPTIONS} value={kind} onChange={setKind} iconOnly />
            {averageCost && (
              <button type="button" aria-pressed={showCost} onClick={() => setShowCost((v) => !v)} className={`${chip} ${showCost ? chipOn : chipOff}`}>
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
                hover.set(null);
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

        {symbol !== PLAN_SYMBOL && (
          // ADR market-data-provenance §4: o fracionário sempre identificado; a linha da posição é a do BBDC3 (o servidor nunca usa o preço do fracionário).
          <p data-testid="fractional-note" className="m-0 border-x border-t border-rule bg-sheet px-3 py-2 text-detail text-ink-2">
            Fracionário — liquidez e último negócio podem diferir do lote padrão. A variação é contra o fechamento anterior do lote padrão (como na corretora); sua posição e o resultado do dia seguem pelo {PLAN_SYMBOL} (lote padrão).
          </p>
        )}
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
                <PriceChart bars={bars} kind={kind} viewKey={`${symbol}:${timeframe}`} averageCost={averageCost} showCost={showCost} position={position} positionSession={positionSession} hover={hover} />
              </Suspense>
            </div>
          )}
        </div>

        {data && bars.length > 0 && (
          <>
            {/* Itens separados pelo espaço do flex, sem “·” solto: no celular a linha quebra e o ponto ficava órfão (Bloco 1). */}
            <p className="mt-2 mb-0 flex flex-wrap items-center gap-x-3 gap-y-1 text-detail text-ink-3">
              {data.source && <Seal>MT5 · corretora</Seal>}
              {data.lastBarAt && (
                <span>
                  último candle {formatDayMonth(data.lastBarAt)} {formatTime(data.lastBarAt)}
                </span>
              )}
              <span>arraste para ver mais</span>
              <span>
                gráfico{" "}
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
                    <strong className="text-ink">Candle verde (alta)</strong>: no período, o preço fechou acima da abertura.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden className="mt-1 inline-block h-3 w-2 shrink-0 bg-chart-down" />
                  <span>
                    <strong className="text-ink">Candle vermelho (queda)</strong>: fechou abaixo da abertura. Os traços finos são a máxima e a mínima.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden className="mt-2 inline-block w-4 shrink-0 border-t-2 border-dashed border-link" />
                  <span>
                    <strong className="text-ink">Linha tracejada amarela</strong>: seu custo médio{averageCost ? ` ${formatBrl(averageCost)}` : ""}. Acima
                    dela, o preço está acima do seu custo médio (sem contar taxas de venda e imposto). O botão “Custo médio” liga e
                    desliga a linha.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden className="mt-1 inline-block h-3 w-2 shrink-0 bg-ink-3 opacity-60" />
                  <span>
                    <strong className="text-ink">Barras de baixo</strong>: quantas ações foram negociadas em cada candle (volume).
                  </span>
                </li>
                {position && (
                  <li className="flex items-start gap-2">
                    <span aria-hidden className="mt-2 inline-block w-4 shrink-0 border-t-2 border-dashed border-gain" />
                    <span>
                      <strong className="text-ink">Linha tracejada verde com “{position.quantity} C”</strong>: “{position.quantity} C” são as ações
                      que você tem agora; a linha é a referência do seu dia — o fechamento de ontem para as ações que você já tinha e o preço pago
                      nas compras de hoje (média ponderada). Suas {position.quantity} ações × a distância até a linha = o resultado do dia, como no
                      Home Broker. Não é o preço médio (custo de compra). A linha é sempre verde; o valor ao lado mostra se o dia está no lucro
                      ou no prejuízo (com “−” na perda).
                    </span>
                  </li>
                )}
              </ul>
            </details>

            <BarsTable bars={bars} symbol={symbol} timeframe={timeframe} word={timeframeInfo.word} />
          </>
        )}
      </Section>
      <AssetList />
      {data?.quote && <DaySummary symbol={symbol} quote={data.quote} />}
    </Page>
  );
}

/**
 * Resumo do dia como no app da corretora (ticket 40), na mesma ordem: fechamento anterior, abertura, máxima, mínima e
 * fechamento (ou preço atual, com o pregão aberto). Tudo vem do servidor (`quote.session`); a web só formata.
 */
function DaySummary({ symbol, quote }: { symbol: ChartSymbol; quote: BarsQuote }) {
  const { session } = quote;
  return (
    <Section id="resumo-do-dia" question={`Como foi o dia de ${symbol}?`}>
      <StatList className="max-w-160" data-testid="day-summary">
        <StatItem label="Fechamento anterior">{quote.session.previousClose ? formatBrl(quote.session.previousClose) : "NÃO INFORMADO"}</StatItem>
        <StatItem label="Abertura">{formatBrl(session.open)}</StatItem>
        <StatItem label="Máxima do dia">{formatBrl(session.high)}</StatItem>
        <StatItem label="Mínima do dia">{formatBrl(session.low)}</StatItem>
        <StatItem label={CLOSE_LABEL[closeWord(quote)]}>{formatBrl(session.close)}</StatItem>
        <StatItem label="Ações negociadas">{formatShares(session.volume)}</StatItem>
        <StatItem label="Volume financeiro (estimado)">{formatTurnoverEstimate(session.turnoverEstimate)}</StatItem>
        <StatItem label="Negócios (Qtd. negociada)">{session.deals ? formatShares(session.deals) : "NÃO INFORMADO"}</StatItem>
      </StatList>
      <p className="mt-3 mb-0 max-w-[65ch] text-note text-ink-3">
        Pregão de {formatSessionDayMonth(session.date)}, pelas barras de 1 min do MT5 gravadas pelo app. Ações negociadas é a soma exata das barras
        (igual ao MT5); o volume financeiro é estimado pelo fechamento de cada minuto; negócios vêm do MT5 (a “Qtd. Negociada” da corretora).
        Volume médio entra com o histórico diário do MT5 (ticket 39).
      </p>
    </Section>
  );
}
