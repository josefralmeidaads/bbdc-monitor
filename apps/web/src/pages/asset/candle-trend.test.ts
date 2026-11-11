import type { BarDto } from "@bbdc/contracts";
import { describe, expect, it } from "vitest";
import { isDoji, shownBar, trendAt } from "./candle-trend.js";

const bar = (open: string, close: string): BarDto => ({ start: "2026-11-10T21:05:00.000Z", open, high: open > close ? open : close, low: open < close ? open : close, close, volume: "100" });

const last = (bars: BarDto[]) => trendAt(bars, bars.length - 1);

// Ticket 43 (decisão do investidor, 11/11/2026): a SETA da etiqueta segue o último negócio pela regra do tick zero
// (sem mudança de preço, herda a última direção válida); a caixa é verde-escura fixa (last-price-tag.ts).
describe("trendAt — direção da seta do último preço (regra do tick zero, ticket 41 restaurada no 43)", () => {
  it("corpo para cima ou para baixo decide sozinho", () => {
    expect(last([bar("13.20", "13.25")])).toBe("up");
    expect(last([bar("13.25", "13.20")])).toBe("down");
  });

  // Print do Home Broker de 10/11/2026: último candle 17:54 com o leilão somado (13,32 → 13,31) ⇒ seta VERMELHA.
  it("10/11 com o leilão somado na 17:54 (13,32 → 13,31) ⇒ queda", () => {
    expect(last([bar("13.33", "13.33"), bar("13.32", "13.31")])).toBe("down");
  });

  it("doji no mesmo preço do anterior herda a última direção que mudou (13,31 depois de 13,32→13,31 ⇒ queda)", () => {
    expect(last([bar("13.33", "13.33"), bar("13.32", "13.31"), bar("13.31", "13.31")])).toBe("down");
  });

  it("doji acima ou abaixo do fechamento anterior segue essa comparação", () => {
    expect(last([bar("13.18", "13.18"), bar("13.19", "13.19")])).toBe("up");
    expect(last([bar("13.20", "13.20"), bar("13.19", "13.19")])).toBe("down");
  });

  it("vários dojis seguidos no mesmo preço voltam até a última mudança", () => {
    expect(last([bar("13.10", "13.18"), bar("13.18", "13.18"), bar("13.18", "13.18"), bar("13.18", "13.18")])).toBe("up");
  });

  it("sem nenhuma mudança no histórico ⇒ estável (nunca alta por padrão)", () => {
    expect(last([bar("13.18", "13.18")])).toBe("flat");
    expect(last([bar("13.18", "13.18"), bar("13.18", "13.18")])).toBe("flat");
  });

  it("decimais comparados como texto (13,50 > 13,49), nunca como float", () => {
    expect(last([bar("13.50", "13.49")])).toBe("down");
    expect(last([bar("13.49", "13.49"), bar("13.50", "13.50")])).toBe("up");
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
