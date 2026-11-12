import { describe, expect, it } from "vitest";
import { negativeCash } from "./cash-notice.js";

// Aviso de caixa negativo (sessão 17, pendência do ticket 11): só avisa, nunca corrige nem bloqueia.
describe("negativeCash — saldo não aplicado abaixo de zero", () => {
  it("positivo e zero (inclusive −0,00) não avisam", () => {
    expect(negativeCash("12.66")).toBeNull();
    expect(negativeCash("0.00")).toBeNull();
    expect(negativeCash("-0.00")).toBeNull();
  });

  it("negativo devolve o valor escrito como dinheiro, com o sinal de menos", () => {
    const NBSP = " "; // dinheiro do app: "R$" e o número nunca quebram de linha
    expect(negativeCash("-0.01")).toBe(`−R$${NBSP}0,01`);
    expect(negativeCash("-461.24")).toBe(`−R$${NBSP}461,24`);
    expect(negativeCash("-1234.50")).toBe(`−R$${NBSP}1.234,50`);
  });

  it("valor fora do contrato é erro, nunca um aviso inventado", () => {
    expect(() => negativeCash("abc")).toThrow();
  });
});
