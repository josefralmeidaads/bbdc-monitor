import type { BarDto } from "@bbdc/contracts";
import { describe, expect, it } from "vitest";
import { isDoji, shownBar, tagTrend } from "./candle-trend.js";

const bar = (open: string, close: string): BarDto => ({ start: "2026-11-10T21:05:00.000Z", open, high: open > close ? open : close, low: open < close ? open : close, close, volume: "100" });

// Etiqueta do último preço como a corretora (prints do investidor de 10/11/2026 às 23:1x, decisão dele: “igual à XP”):
// o último candle fechou igual ou acima da abertura ⇒ verde. Leilão das 18:05 (13,31 → 13,31) ⇒ VERDE.
describe("tagTrend — cor da etiqueta do último preço", () => {
  it("fechou acima ⇒ alta; abaixo ⇒ queda", () => {
    expect(tagTrend(bar("13.20", "13.25"))).toBe("up");
    expect(tagTrend(bar("13.32", "13.31"))).toBe("down");
  });

  it("doji (abertura = fechamento, o leilão das 18:05 a 13,31) ⇒ alta, verde como a corretora", () => {
    expect(tagTrend(bar("13.31", "13.31"))).toBe("up");
  });

  it("decimais comparados como texto (13,50 > 13,49), nunca como float", () => {
    expect(tagTrend(bar("13.50", "13.49"))).toBe("down");
  });
});

describe("isDoji — o candle é desenhado neutro (traço cinza), como na corretora", () => {
  it("abertura igual ao fechamento", () => {
    expect(isDoji(bar("13.31", "13.31"))).toBe(true);
    expect(isDoji(bar("13.32", "13.31"))).toBe(false);
  });
});

// Cabeçalho do Home Broker (prints de 10/11/2026): mostra o candle em que o mouse passou e ele FICA ao sair do gráfico.
// A cor da etiqueta do último preço NÃO segue esse candle (cursor no 16:25, de alta, com a etiqueta vermelha).
describe("candle mostrado no cabeçalho, como o Home Broker", () => {
  const at = (start: string, open: string, close: string): BarDto => ({ ...bar(open, close), start });
  const day = [at("2026-11-10T19:33:00.000Z", "13.24", "13.23"), at("2026-11-10T20:31:00.000Z", "13.28", "13.30"), at("2026-11-10T20:54:00.000Z", "13.32", "13.31"), at("2026-11-10T21:05:00.000Z", "13.31", "13.31")];

  it("candle marcado ⇒ ele; sem marca ⇒ nenhum (a corretora mostra “Abr –”)", () => {
    expect(shownBar(day, day[1]!)).toBe(day[1]);
    expect(shownBar(day, null)).toBeUndefined();
  });

  it("marca de uma série antiga (outro mercado ou tempo) é ignorada ⇒ nenhum", () => {
    expect(shownBar(day, at("2026-11-07T13:00:00.000Z", "13.00", "13.10"))).toBeUndefined();
  });

  it("o candle marcado é lido da série atual (o candle corrente atualiza a cada 2 s)", () => {
    const stale = at("2026-11-10T21:05:00.000Z", "13.31", "13.30");
    expect(shownBar(day, stale)).toBe(day[3]);
    expect(shownBar([], null)).toBeUndefined();
  });
});
