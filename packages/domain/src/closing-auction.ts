import { Decimal } from "./decimal.js";
import { closingCallStart, saoPauloTime, type B3Calendar } from "./market-calendar.js";
import { mergeBars, type PriceBar } from "./price-bars.js";
import { saoPauloDate } from "./symbols.js";

/**
 * Soma o leilão de fechamento na última barra M1 antes do call, como o Home Broker e o histórico do MT5 (ticket 43):
 * ao vivo, o terminal monta um candle próprio às 18:05; a XP e o histórico mostram tudo na 17:54 (10/11/2026:
 * 7.300 + 964.700 = 972.000). Barras a partir do call vão para a última barra anterior **do mesmo dia na entrada**;
 * sem ela, ficam como estão (nada se perde). Idempotente; saída em ordem.
 */
export function foldClosingAuction(bars: readonly PriceBar[], calendar: B3Calendar): PriceBar[] {
  const byDay = new Map<string, PriceBar[]>();
  for (const bar of [...bars].sort((a, b) => a.start.getTime() - b.start.getTime())) {
    const day = saoPauloDate(bar.start);
    byDay.set(day, [...(byDay.get(day) ?? []), bar]);
  }
  const result: PriceBar[] = [];
  for (const [day, dayBars] of byDay) {
    const call = closingCallStart(day, calendar);
    const before = call ? dayBars.filter((b) => b.start.getTime() < call.getTime()) : dayBars;
    const auction = call ? dayBars.filter((b) => b.start.getTime() >= call.getTime()) : [];
    const target = before.at(-1);
    if (!target || auction.length === 0) {
      result.push(...dayBars);
      continue;
    }
    result.push(...before.slice(0, -1), { ...mergeBars([target, ...auction]), start: target.start });
  }
  return result;
}

/** O que corrigir num histórico gravado para ficar com o leilão somado: barras a regravar e inícios a remover. */
export interface AuctionFoldPlan {
  upsert: PriceBar[];
  remove: Date[];
}

const sameValues = (a: PriceBar, b: PriceBar) => (["open", "high", "low", "close", "volume"] as const).every((k) => new Decimal(a[k]).eq(b[k]));

/** Plano da correção explícita (`pnpm bars:fold-auction`): mesma regra da coleta; vazio quando já está somado. */
export function planAuctionFold(stored: readonly PriceBar[], calendar: B3Calendar): AuctionFoldPlan {
  const folded = foldClosingAuction(stored, calendar);
  const kept = new Set(folded.map((b) => b.start.getTime()));
  const before = new Map(stored.map((b) => [b.start.getTime(), b]));
  return {
    upsert: folded.filter((b) => {
      const original = before.get(b.start.getTime());
      return !original || !sameValues(original, b);
    }),
    remove: [...stored]
      .filter((b) => !kept.has(b.start.getTime()))
      .map((b) => b.start)
      .sort((a, b) => a.getTime() - b.getTime()),
  };
}

const label = (at: Date) => `${saoPauloDate(at).slice(8, 10)}/${saoPauloDate(at).slice(5, 7)} ${saoPauloTime(at)}`;
const ohlcv = (b: PriceBar) => `${b.open}/${b.high}/${b.low}/${b.close} vol ${b.volume}`;

/**
 * Trava da correção explícita (revisão de 11/11/2026): o plano só pode ser aplicado se cada barra regravada for igual à
 * do histórico do MT5 do mesmo dia (somado pela mesma regra) e se o MT5 não tiver as barras a remover. Sem isso, uma
 * 17:54 já somada + um 18:05 que sobrou contaria o leilão duas vezes — e os totais do dia nem mudariam. Vazio = pode aplicar.
 */
export function planConflicts(plan: AuctionFoldPlan, providerBars: readonly PriceBar[], calendar: B3Calendar): string[] {
  const provider = new Map(foldClosingAuction(providerBars, calendar).map((b) => [b.start.getTime(), b]));
  const problems: string[] = [];
  for (const bar of plan.upsert) {
    const reference = provider.get(bar.start.getTime());
    if (!reference) problems.push(`${label(bar.start)}: o MT5 não tem esta barra`);
    else if (!sameValues(reference, bar)) problems.push(`${label(bar.start)}: plano ${ohlcv(bar)} ≠ MT5 ${ohlcv(reference)}`);
  }
  for (const at of plan.remove) if (provider.has(at.getTime())) problems.push(`${label(at)}: o MT5 ainda tem esta barra (não pode ser removida)`);
  return problems;
}

