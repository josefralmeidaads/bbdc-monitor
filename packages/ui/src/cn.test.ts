import { describe, expect, it } from "vitest";
import { cn } from "./cn.js";

// O preset troca a escala do Tailwind por tokens próprios (styles.css). Sem ensinar isso ao tailwind-merge,
// ele confunde tamanho com cor (`text-note` × `text-ink-2`) e apaga uma das classes em silêncio.
describe("cn() com os tokens Atlas/JFA", () => {
  it("tamanho e cor do texto convivem", () => {
    expect(cn("text-note", "text-ink-2")).toBe("text-note text-ink-2");
    expect(cn("text-detail font-semibold", "text-gain")).toBe("text-detail font-semibold text-gain");
  });

  it("a última cor de texto vence; o último tamanho vence", () => {
    expect(cn("text-ink-2", "text-ink")).toBe("text-ink");
    expect(cn("text-note", "text-detail")).toBe("text-detail");
    expect(cn("text-loss", "text-gain")).toBe("text-gain");
  });

  it("raios do design system se substituem (inclusive pill)", () => {
    expect(cn("rounded-md", "rounded-sm")).toBe("rounded-sm");
    expect(cn("rounded-pill", "rounded-md")).toBe("rounded-md");
  });

  it("cores de fundo e borda com opacidade se substituem; largura e cor da borda convivem", () => {
    expect(cn("bg-sheet", "bg-gain/10")).toBe("bg-gain/10");
    expect(cn("border border-rule", "border-rule-strong")).toBe("border border-rule-strong");
  });

  it("papel tipográfico (type-*) não some com a cor", () => {
    expect(cn("type-caption", "text-ink-3")).toBe("type-caption text-ink-3");
  });

  it("espaçamento do Tailwind continua funcionando e ignora valores falsos", () => {
    expect(cn("px-6", false, undefined, null, "px-4")).toBe("px-4");
  });
});
