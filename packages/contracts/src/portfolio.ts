import { z } from "zod";

/** Dinheiro trafega como string decimal com 2 casas (spec 050), nunca `number`. */
const money = z.string().regex(/^-?\d+\.\d{2}$/, "valor em reais: string decimal com 2 casas");
/** Percentual com 2 casas, também string decimal ("4.48" = 4,48%). */
const percent = z.string().regex(/^-?\d+\.\d{2}$/, "percentual: string decimal com 2 casas");

/** Único ativo do plano (DR-02). A posição é marcada sempre pelo lote padrão (ADR-0006 §4). */
export const PLAN_SYMBOL = "BBDC3";

export const recommendationLabelSchema = z.enum(["MANTER", "AVALIAR_COMPRA", "AVALIAR_VENDA", "REVISAR_RISCO", "DADOS_INSUFICIENTES"]);
export type RecommendationLabel = z.infer<typeof recommendationLabelSchema>;

/** GLOSSARY: Qualidade do dado (spec 040). `AO_VIVO_VERIFICADO` é inalcançável no MVP. */
export const dataQualitySchema = z.enum(["AO_VIVO_VERIFICADO", "ATRASADO", "ULTIMO_FECHAMENTO", "DESATUALIZADO", "INDISPONIVEL"]);
export type DataQualityDto = z.infer<typeof dataQualitySchema>;

export const quoteSourceSchema = z.object({
  name: z.enum(["FAKE", "BRAPI", "B3_COTAHIST", "MANUAL", "MT5"]),
  plan: z.string().nullable(),
  declaredDelaySeconds: z.number().int().nonnegative().nullable(),
  termsUrl: z.url().nullable(),
});

/** Cotação que marcou a posição: sempre BBDC3 lote padrão com `marketTimestamp` (DR-04, ADR-0006). */
export const markQuoteSchema = z.object({
  quoteId: z.uuid(),
  price: money,
  marketTimestamp: z.iso.datetime(),
  receivedAt: z.iso.datetime(),
  /** Idade = `servedAt − marketTimestamp` (GLOSSARY: Idade). */
  quoteAgeSeconds: z.number().int().nonnegative(),
  /** `classifyFreshness` no momento da resposta (calendário B3). DESATUALIZADO marca com aviso (DR-04). */
  dataQuality: dataQualitySchema,
  /** Sempre `false` no MVP: nenhuma fonte tem contrato de tempo real (ADR-0006 §3). */
  isRealtimeVerified: z.literal(false),
  source: quoteSourceSchema,
});

export const holdingSchema = z.object({
  symbol: z.string(),
  quantity: z.number().int().nonnegative(),
  actualTotalCost: money,
  averageCost: money.nullable(),
  /** P&L realizado das vendas (DR-05, ticket 11), separado do bruto. */
  realizedPnl: money,
  /** Proventos líquidos recebidos (DR-17), fora do P&L bruto. */
  incomeReceived: money,
  /** `null` ⇒ sem cotação elegível; valor e P&L também ficam `null` (UI mostra “—”). */
  mark: markQuoteSchema.nullable(),
  marketValue: money.nullable(),
  grossPnl: money.nullable(),
  grossPnlPct: percent.nullable(),
  /**
   * Resultado do dia (DR-07 v2, 11/11/2026) pelo MESMO preço que marca a posição: valor agora − valor na abertura
   * (`quantidade na abertura × fechamento anterior`) − compras do pregão (custo pago) + vendas do pregão (líquido).
   * `quantity` = quantidade atual; `reference` = referência do dia (o preço que zera o resultado); % sobre o capital do dia
   * (abertura + compras). Fechamento anterior = última barra M1 do LOTE PADRÃO antes do pregão da cotação (ADR-0006 §4).
   * `null` sem cotação elegível, sem fechamento anterior (com ações na abertura) ou sem posição — nunca zero inventado.
   */
  day: z
    .object({
      /** Pregão da cotação (`AAAA-MM-DD`, São Paulo): com cotação velha, o resultado é daquele pregão, não de hoje. */
      sessionDate: z.iso.date(),
      quantity: z.number().int().positive(),
      reference: money,
      dayResult: money,
      dayPct: percent,
    })
    .nullable(),
});

export const portfolioResponseSchema = z.object({
  holdings: z.array(holdingSchema),
  cash: z.object({
    unappliedBalance: money,
    budget: money.nullable(),
    reconciledAt: z.iso.datetime().nullable(),
  }),
  /**
   * Rótulo de triagem (nunca ordem). `null` ⇒ plano ainda não avaliado: a avaliação das faixas
   * (DR-08..10) chega no ticket 14. Hoje só o gate de dados emite `DADOS_INSUFICIENTES`.
   */
  recommendation: z
    .object({
      label: recommendationLabelSchema,
      explanation: z.string(),
      evaluatedAt: z.iso.datetime(),
    })
    .nullable(),
  disclaimer: z.string(),
  servedAt: z.iso.datetime(),
});

export type QuoteSourceDto = z.infer<typeof quoteSourceSchema>;
export type HoldingDto = z.infer<typeof holdingSchema>;
export type PortfolioResponse = z.infer<typeof portfolioResponseSchema>;

export const DECISION_SUPPORT_DISCLAIMER = "Apoio à decisão. Não é recomendação profissional nem ordem de negociação.";
