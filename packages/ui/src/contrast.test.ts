import { describe, expect, it } from "vitest";
import { contrastRatio, relativeLuminance } from "./contrast.js";

// Referências independentes: definição da WCAG e o verificador da WebAIM.
describe("contrastRatio", () => {
  it("preto sobre branco é 21:1 e a ordem não importa", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#000000")).toBeCloseTo(21, 5);
  });

  it("cor igual ao fundo é 1:1", () => {
    expect(contrastRatio("#3d4b63", "#3d4b63")).toBeCloseTo(1, 5);
  });

  it("#767676 sobre branco passa AA (4,54) e #777777 não passa (4,48)", () => {
    expect(contrastRatio("#767676", "#ffffff")).toBeCloseTo(4.54, 2);
    expect(contrastRatio("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });

  it("luminância relativa nos extremos", () => {
    expect(relativeLuminance("#ffffff")).toBe(1);
    expect(relativeLuminance("#000000")).toBe(0);
  });

  it("recusa cor fora do formato #rrggbb", () => {
    expect(() => contrastRatio("#fff", "#000000")).toThrow(/inválida/);
    expect(() => contrastRatio("rgb(0 0 0)", "#000000")).toThrow(/inválida/);
  });
});
