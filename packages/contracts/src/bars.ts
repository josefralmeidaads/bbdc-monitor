import { z } from "zod";
import { dataQualitySchema, quoteSourceSchema } from "./portfolio.js";

/** Preço da barra: string decimal com 2 casas (spec 050), nunca `number`. */
const price = z.string().regex(/^\d+\.\d{2}$/, "preço: string decimal com 2 casas");
/** Valor com sinal e 2 casas: percentual ("1.19" = +1,19%) ou resultado em reais ("-4.80"). */
const signedTwoDecimals = z.string().regex(/^-?\d+\.\d{2}$/);
/** Ativo do plano no lote padrão ou no fracionário. */
const chartSymbolSchema = z.enum(["BBDC3", "BBDC3F"]);

export const barTimeframeSchema = z.enum(["1m", "5m", "15m", "1h", "1D"]);
export const barRangeSchema = z.enum(["1D", "5D", "1M", "3M", "6M"]);
export type BarTimeframeDto = z.infer<typeof barTimeframeSchema>;
export type BarRangeDto = z.infer<typeof barRangeSchema>;

/** Até onde cada tempo gráfico vai (limita o tamanho da resposta e mantém o gráfico legível). */
export const MAX_RANGE_FOR_TIMEFRAME: Record<BarTimeframeDto, BarRangeDto> = {
  "1m": "5D",
  "5m": "1M",
  "15m": "1M",
  "1h": "6M",
  "1D": "6M",
};
const RANGE_ORDER = barRangeSchema.options;

/** Query de `GET /api/v1/bars` (ADR-0011). Padrão: BBDC3, 5 min, último pregão. */
export const barsQuerySchema = z
  .object({
    symbol: chartSymbolSchema.default("BBDC3"),
    timeframe: barTimeframeSchema.default("5m"),
    range: barRangeSchema.default("1D"),
    /** Incremental: só os candles a partir do que contém este instante (o mais recente que a tela já tem). */
    since: z.iso.datetime().optional(),
  })
  .refine((q) => RANGE_ORDER.indexOf(q.range) <= RANGE_ORDER.indexOf(MAX_RANGE_FOR_TIMEFRAME[q.timeframe]), {
    message: "período longo demais para esse tempo gráfico",
    path: ["range"],
  });

export type BarsQuery = z.infer<typeof barsQuerySchema>;

export const barDtoSchema = z.object({
  start: z.iso.datetime(),
  open: price,
  high: price,
  low: price,
  close: price,
  /** Ações negociadas (inteiro em string). */
  volume: z.string().regex(/^\d+$/),
});
export type BarDto = z.infer<typeof barDtoSchema>;

export const barsResponseSchema = z.object({
  symbol: chartSymbolSchema,
  market: z.enum(["LOTE_PADRAO", "FRACIONARIO"]),
  timeframe: barTimeframeSchema,
  range: barRangeSchema,
  /** `null` quando não há barras. Nunca “ao vivo” (ADR-0006). */
  source: quoteSourceSchema.nullable(),
  bars: z.array(barDtoSchema),
  /** Cabeçalho como o Home Broker: último preço e variação contra o fechamento do pregão anterior (M1 gravado). */
  quote: z
    .object({
      last: price,
      previousClose: price.nullable(),
      /** Percentual com 2 casas ("1.19" = +1,19%); `null` sem pregão anterior gravado. */
      changePct: signedTwoDecimals.nullable(),
      /**
       * Procedência do último negócio do MT5 (ADR-0006/0011): horário do negócio, idade e qualidade pela mesma regra
       * da Início (`classifyFreshness`). `null` = nenhum snapshot do MT5 gravado. Nunca “ao vivo”.
       */
      lastTrade: z
        .object({ price, marketTimestamp: z.iso.datetime(), quoteAgeSeconds: z.number().int().nonnegative(), dataQuality: dataQualitySchema })
        .nullable(),
      /**
       * Resumo do dia da própria série, como o app da corretora (ticket 40): abertura = 1º negócio do pregão, máxima e
       * mínima de todo o pregão, fechamento = último negócio (= `last`). Sempre do pregão inteiro, mesmo com `since`.
       * Vem das barras M1 gravadas: pregão com lacuna de coleta pode não ter a máxima/mínima real (sem estimativa).
       * `volume` = ações negociadas no pregão (soma das barras; em 10/11/2026 igual ao `session_volume` do MT5).
       * `turnoverEstimate` = volume financeiro ESTIMADO em R$ (ações × fechamento de cada minuto; a tela mostra “≈”).
       */
      session: z.object({
        date: z.iso.date(),
        /** Fechamento anterior REAL desse pregão (o `quote.previousClose` vira para o fechamento do dia às 21:50). */
        previousClose: price.nullable(),
        /** Negócios do pregão (`session_deals` do MT5; a “Qtd. Negociada” da corretora). `null` = o MT5 não informou. */
        deals: z.string().regex(/^\d+$/).nullable(),
        open: price,
        high: price,
        low: price,
        close: price,
        volume: z.string().regex(/^\d+$/),
        turnoverEstimate: z.string().regex(/^\d+\.\d{2}$/),
      }),
    })
    .nullable(),
  /**
   * Linha da posição como no Home Broker (DR-07 v2, 11/11/2026): `quantity` = ações AGORA (“75 C”), `reference` = referência
   * do dia (fechamento anterior para as ações da abertura e preço pago nas compras do pregão, ponderados; NÃO é o preço médio)
   * e `dayResult` = resultado real do dia (calculado no servidor). `null` sem posição ou sem fechamento anterior.
   * Igual nas duas séries (BBDC3 e BBDC3F): sempre pelo preço do lote padrão, nunca pelo do fracionário (ADR-0006 §4, ticket 35).
   * `sessionDate` = pregão do resultado (o do último candle do LOTE PADRÃO): antes do 1º negócio do dia é o anterior e o chip
   * mostra a data (decisão de 12/11/2026); no BBDC3F pode ser diferente de `quote.session.date`, que é o do fracionário.
   */
  position: z
    .object({
      quantity: z.number().int().positive(),
      reference: price,
      dayResult: signedTwoDecimals,
      dayPct: signedTwoDecimals,
      sessionDate: z.iso.date(),
    })
    .nullable(),
  /** Início da barra mais recente gravada (qualquer período); `null` = nenhuma. */
  lastBarAt: z.iso.datetime().nullable(),
  servedAt: z.iso.datetime(),
});
export type BarsResponse = z.infer<typeof barsResponseSchema>;
