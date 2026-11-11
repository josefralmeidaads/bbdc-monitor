import { describe, expect, it } from "vitest";
import { B3_CALENDAR } from "./b3-calendar.js";
import { foldClosingAuction, planAuctionFold, planConflicts } from "./closing-auction.js";
import type { PriceBar } from "./price-bars.js";

const at = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
const bar = (date: string, time: string, open: string, high: string, low: string, close: string, volume: string): PriceBar => ({ start: at(date, time), open, high, low, close, volume });

describe("foldClosingAuction — leilão de fechamento na última barra antes do call, como o Home Broker (ticket 43)", () => {
  // Print do Home Broker XP de 10/11/2026 (candle 17:54): Abr 13,32 · Máx 13,33 · Mín 13,31 · Fch 13,31 · Vol 972,00K.
  it("BBDC3 10/11: o candle das 18:05 (964.700) entra na 17:54 (7.300) e vira 972.000, igual à XP", () => {
    const live = [
      bar("2026-11-10", "17:53", "13.33", "13.33", "13.32", "13.33", "42600"),
      bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "7300"),
      bar("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700"),
    ];

    expect(foldClosingAuction(live, B3_CALENDAR)).toEqual([
      bar("2026-11-10", "17:53", "13.33", "13.33", "13.32", "13.33", "42600"),
      bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "972000"),
    ]);
  });

  // Histórico do MT5 lido em 11/11 (pnpm bars:check): BBDC3F 17:54 = 13,34 / 13,34 / 13,32 / 13,32 / 918.
  it("BBDC3F 10/11: leilão às 18:03 baixa a mínima e o fechamento da 17:54 para 13,32", () => {
    const live = [bar("2026-11-10", "17:54", "13.34", "13.34", "13.33", "13.34", "68"), bar("2026-11-10", "18:03", "13.32", "13.32", "13.32", "13.32", "850")];

    expect(foldClosingAuction(live, B3_CALENDAR)).toEqual([bar("2026-11-10", "17:54", "13.34", "13.34", "13.32", "13.32", "918")]);
  });

  // 04/11/2026 no banco: o BBDC3F não teve negócio às 17:54; o leilão está na 17:53.
  it("sem negócio às 17:54, o leilão entra na última barra antes do call (17:53)", () => {
    const live = [bar("2026-11-04", "17:53", "12.89", "12.89", "12.88", "12.88", "100"), bar("2026-11-04", "18:02", "12.86", "12.86", "12.86", "12.86", "1379")];

    expect(foldClosingAuction(live, B3_CALENDAR)).toEqual([bar("2026-11-04", "17:53", "12.89", "12.89", "12.86", "12.86", "1479")]);
  });

  it("vários pregões: cada leilão vai para o próprio dia; a abertura do dia seguinte não é tocada; saída em ordem", () => {
    const input = [
      bar("2026-11-11", "10:00", "13.30", "13.35", "13.29", "13.34", "500000"),
      bar("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700"),
      bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "7300"),
    ];

    expect(foldClosingAuction(input, B3_CALENDAR)).toEqual([
      bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "972000"),
      bar("2026-11-11", "10:00", "13.30", "13.35", "13.29", "13.34", "500000"),
    ]);
  });

  it("já somado (histórico do MT5) não muda nada; leilão sem barra anterior do dia na entrada fica como está (nada se perde)", () => {
    const folded = [bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "972000")];
    expect(foldClosingAuction(folded, B3_CALENDAR)).toEqual(folded);

    const orphan = [bar("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700")];
    expect(foldClosingAuction(orphan, B3_CALENDAR)).toEqual(orphan);
  });

  // Pedido do investidor (11/11): o leilão pode fechar acima, abaixo ou igual à abertura da barra que o recebe.
  it.each([
    { name: "acima da abertura", auction: "13.40", high: "13.40", low: "13.31", close: "13.40" },
    { name: "abaixo da abertura", auction: "13.25", high: "13.33", low: "13.25", close: "13.25" },
    { name: "igual à abertura", auction: "13.32", high: "13.33", low: "13.31", close: "13.32" },
  ])("leilão $name: abertura da 17:54 mantida, máxima/mínima/fechamento pelo leilão, volume somado", ({ auction, high, low, close }) => {
    const live = [bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "7300"), bar("2026-11-10", "18:05", auction, auction, auction, auction, "964700")];

    expect(foldClosingAuction(live, B3_CALENDAR)).toEqual([bar("2026-11-10", "17:54", "13.32", high, low, close, "972000")]);
  });

  it("reexecutar sobre o resultado não soma o volume de novo (idempotente)", () => {
    const live = [bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "7300"), bar("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700")];
    const once = foldClosingAuction(live, B3_CALENDAR);

    expect(foldClosingAuction(once, B3_CALENDAR)).toEqual(once);
    expect(once[0]?.volume).toBe("972000");
  });

  it("vários negócios no leilão (barras 18:00 e 18:05): somados uma vez cada, fechamento do último", () => {
    const live = [
      bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "7300"),
      bar("2026-11-10", "18:00", "13.30", "13.30", "13.30", "13.30", "100"),
      bar("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964600"),
    ];

    expect(foldClosingAuction(live, B3_CALENDAR)).toEqual([bar("2026-11-10", "17:54", "13.32", "13.33", "13.30", "13.31", "972000")]);
  });
});

describe("planAuctionFold — correção de barras já gravadas (pnpm bars:fold-auction, ticket 43)", () => {
  // Banco real de 11/11/2026: 10/11 é o único pregão com o leilão separado; 09/11 já está somado (691.000 na 17:54).
  const stored = [
    bar("2026-11-09", "17:54", "13.41", "13.42", "13.39", "13.42", "691000"),
    bar("2026-11-10", "17:53", "13.33", "13.33", "13.32", "13.33", "42600"),
    bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "7300"),
    bar("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700"),
  ];

  it("10/11: regrava só a 17:54 (972.000) e remove só o 18:05; 09/11 e 17:53 não entram", () => {
    expect(planAuctionFold(stored, B3_CALENDAR)).toEqual({
      upsert: [bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "972000")],
      remove: [at("2026-11-10", "18:05")],
    });
  });

  it("depois de aplicada, o plano fica vazio (rodar de novo não muda nada)", () => {
    const after = [stored[0]!, stored[1]!, bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "972000")];

    expect(planAuctionFold(after, B3_CALENDAR)).toEqual({ upsert: [], remove: [] });
  });
});

// Revisão de código (11/11): uma 17:54 já somada + um 18:05 que sobrou (ex.: backup antigo restaurado) seria somada DE NOVO
// (1.936.700) e os totais do dia não mudariam. A correção só vale se o resultado for igual ao histórico do MT5.
describe("planConflicts — o plano só é aplicado se bater com o histórico do MT5 do mesmo dia", () => {
  const mt5History = [bar("2026-11-10", "17:53", "13.33", "13.33", "13.32", "13.33", "42600"), bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "972000")];

  it("10/11 (separado no banco, somado no MT5): plano igual ao MT5 ⇒ sem conflito", () => {
    const stored = [mt5History[0]!, bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "7300"), bar("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700")];

    expect(planConflicts(planAuctionFold(stored, B3_CALENDAR), mt5History, B3_CALENDAR)).toEqual([]);
  });

  it("17:54 já somada + 18:05 que sobrou: o plano daria 1.936.700 ≠ 972.000 do MT5 ⇒ conflito, nada é aplicado", () => {
    const stored = [mt5History[0]!, mt5History[1]!, bar("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700")];

    expect(planConflicts(planAuctionFold(stored, B3_CALENDAR), mt5History, B3_CALENDAR)).toEqual([
      "10/11 17:54: plano 13.32/13.33/13.31/13.31 vol 1936700 ≠ MT5 13.32/13.33/13.31/13.31 vol 972000",
    ]);
  });

  it("MT5 ao vivo (leilão ainda separado) é somado pela mesma regra antes de comparar; barra que o MT5 não tem é conflito", () => {
    const live = [mt5History[0]!, bar("2026-11-10", "17:54", "13.32", "13.33", "13.31", "13.31", "7300"), bar("2026-11-10", "18:05", "13.31", "13.31", "13.31", "13.31", "964700")];
    const stored = [...live];
    expect(planConflicts(planAuctionFold(stored, B3_CALENDAR), live, B3_CALENDAR)).toEqual([]);
    expect(planConflicts(planAuctionFold(stored, B3_CALENDAR), [mt5History[0]!], B3_CALENDAR)).toEqual(["10/11 17:54: o MT5 não tem esta barra"]);
  });
});

