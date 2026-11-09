import { describe, expect, it } from "vitest";
import { isNavItemActive } from "./nav.js";

const inicio = { href: "/" };
const plano = { href: "/plano" };
const mais = { href: "/mais", matches: ["/mais", "/historico", "/configuracoes"] };

describe("isNavItemActive", () => {
  it("Início só fica ativo na raiz exata", () => {
    expect(isNavItemActive(inicio, "/")).toBe(true);
    expect(isNavItemActive(inicio, "/plano")).toBe(false);
  });

  it("item fica ativo no próprio caminho e em subcaminhos", () => {
    expect(isNavItemActive(plano, "/plano")).toBe(true);
    expect(isNavItemActive(plano, "/plano/versao/3")).toBe(true);
  });

  it("não confunde prefixo de texto com subcaminho", () => {
    expect(isNavItemActive(plano, "/planos")).toBe(false);
  });

  it("'Mais' agrupa Histórico e Configurações", () => {
    expect(isNavItemActive(mais, "/historico")).toBe(true);
    expect(isNavItemActive(mais, "/configuracoes")).toBe(true);
    expect(isNavItemActive(mais, "/ativo")).toBe(false);
  });

  it("barra final não muda o resultado", () => {
    expect(isNavItemActive(plano, "/plano/")).toBe(true);
  });
});
