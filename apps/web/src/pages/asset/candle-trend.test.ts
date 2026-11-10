import type { BarDto } from "@bbdc/contracts";
import { describe, expect, it } from "vitest";
import { isDoji, trendAt } from "./candle-trend.js";

const bar = (open: string, close: string): BarDto => ({ start: "2026-11-10T21:05:00.000Z", open, high: open > close ? open : close, low: open < close ? open : close, close, volume: "100" });
const last = (bars: BarDto[]) => trendAt(bars, bars.length - 1);

describe("trendAt — cor da etiqueta do último preço, como o Home Broker (regra do tick zero)", () => {
  it("corpo para cima ou para baixo decide sozinho", () => {
    expect(last([bar("13.20", "13.25")])).toBe("up");
    expect(last([bar("13.25", "13.20")])).toBe("down");
  });

  // Dados reais de 10/11/2026 e print da corretora depois das 18h: 17:54 abre 13,32 e fecha 13,31 (queda); o leilão das
  // 18:05 abre e fecha em 13,31 (doji, mesmo preço). A corretora pinta a etiqueta de VERMELHO; o app pintava de verde.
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
    expect(last([bar("13.49", "13.49"), bar("13.50", "13.50")])).toBe("up");
  });
});

describe("isDoji — o candle é desenhado neutro (traço cinza), como na corretora", () => {
  it("abertura igual ao fechamento", () => {
    expect(isDoji(bar("13.31", "13.31"))).toBe(true);
    expect(isDoji(bar("13.32", "13.31"))).toBe(false);
  });
});
