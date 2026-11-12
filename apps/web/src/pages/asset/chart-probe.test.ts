import { describe, expect, it } from "vitest";
import { visibleWindow } from "./chart-probe.js";

// Janela visível medida pela escala LÓGICA do Lightweight Charts (índice 0 = 1º candle; frações = meio candle).
const starts = (n: number) => Array.from({ length: n }, (_, i) => new Date(Date.UTC(2026, 10, 11, 13, 0 + i)).toISOString());

describe("visibleWindow — o que está na tela, a partir do intervalo lógico", () => {
  it("9 candles inteiros + 6 posições vazias à direita (rightOffset 6, fitContent)", () => {
    expect(visibleWindow({ from: -0.5, to: 14.5 }, starts(9))).toEqual({
      firstIndex: 0,
      lastIndex: 8,
      lastBarIndex: 8,
      visibleBars: 9,
      emptySlotsRight: 6,
      firstBarStart: "2026-11-11T13:00:00.000Z",
      lastBarStart: "2026-11-11T13:08:00.000Z",
    });
  });

  it("pregão de 467 candles aberto como o app abre (from = n − 180, to = n + 6): 287..466 visíveis, 7 posições vazias", () => {
    // Vazias = 467..473 (inclusivo); a 473 tem o centro exatamente na borda direita — conta, como o candle em `from`.
    const w = visibleWindow({ from: 287, to: 473 }, starts(467));
    expect([w.firstIndex, w.lastIndex, w.visibleBars, w.emptySlotsRight]).toEqual([287, 466, 180, 7]);
  });

  it("arrastado para o passado: o último candle saiu da tela e não há vazio à direita", () => {
    const w = visibleWindow({ from: 100.4, to: 199.6 }, starts(467));
    expect([w.firstIndex, w.lastIndex, w.visibleBars, w.emptySlotsRight]).toEqual([101, 199, 99, 0]);
  });

  it("sem intervalo (gráfico sem dados) ou sem candles: nada visível, sem inventar horário", () => {
    expect(visibleWindow(null, starts(9))).toMatchObject({ visibleBars: 0, firstBarStart: null, lastBarStart: null });
    expect(visibleWindow({ from: 0, to: 10 }, [])).toMatchObject({ visibleBars: 0, lastBarIndex: -1, emptySlotsRight: 0 });
  });
});
