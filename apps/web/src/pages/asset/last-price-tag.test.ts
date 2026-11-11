import { contrastRatio, relativeLuminance } from "@bbdc/ui";
import { describe, expect, it } from "vitest";
import { isDark, lastPriceTagColors, mixHex, type TagPalette } from "./last-price-tag.js";

// Valores reais de packages/ui/src/tokens.css (tema escuro e claro).
const dark: TagPalette = { sheet: "#1b1b1b", ground: "#121212", ink: "#f2f2f2", ink2: "#c2c2c2", gain: "#3ddc97", up: "#2ebd85", down: "#f6465d" };
const light: TagPalette = { sheet: "#ffffff", ground: "#f4f4f2", ink: "#141414", ink2: "#474747", gain: "#0a6e44", up: "#0b8f5e", down: "#d6334a" };
const rgb = (hex: string) => [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];

// Print do Home Broker XP (10/11/2026): caixa verde-escura com o preço em branco e seta na cor do último negócio.
describe("lastPriceTagColors — etiqueta do último preço como a XP (ticket 43)", () => {
  it.each([
    ["escuro", dark],
    ["claro", light],
  ])("tema %s: a caixa é a mesma em alta, queda e estável — a cor da caixa não é a direção do mercado", (_name, palette) => {
    const boxes = (["up", "down", "flat"] as const).map((trend) => lastPriceTagColors(trend, palette).box);
    expect(new Set(boxes).size).toBe(1);
  });

  it.each([
    ["escuro", dark],
    ["claro", light],
  ])("tema %s: seta verde na alta, vermelha na queda, cinza neutro sem direção (cores do gráfico)", (_name, palette) => {
    expect(lastPriceTagColors("up", palette).arrow).toBe(palette.up);
    expect(lastPriceTagColors("down", palette).arrow).toBe(palette.down);
    expect(lastPriceTagColors("flat", palette).arrow).toBe(palette.ink2);
  });

  it.each([
    ["escuro", dark],
    ["claro", light],
  ])("tema %s: caixa verde-escura (verde domina, luminância baixa) e preço legível nela (contraste AA ≥ 4,5)", (_name, palette) => {
    const { box, text } = lastPriceTagColors("down", palette);
    const [r, g, b] = rgb(box);
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
    expect(relativeLuminance(box)).toBeLessThan(0.08);
    expect(contrastRatio(text, box)).toBeGreaterThanOrEqual(4.5);
  });
});

// Auditoria no build do celular (11/11/2026): o CSS minificado entrega `--sheet: #fff` (3 dígitos); com 6 dígitos só,
// o tema claro virava “escuro” e a caixa saía verde-clara. Valor medido no navegador: sheet "#fff".
describe("cores curtas do CSS minificado (#fff)", () => {
  it("#fff é claro, como #ffffff; #121212 é escuro", () => {
    expect(isDark("#fff")).toBe(false);
    expect(isDark("#ffffff")).toBe(false);
    expect(isDark("#121212")).toBe(true);
  });

  it("misturar com #fff dá o mesmo que com #ffffff", () => {
    expect(mixHex("#0a6e44", "#fff", 0.15)).toBe(mixHex("#0a6e44", "#ffffff", 0.15));
    expect(mixHex("#0a6e44", "#ffffff", 0.15)).toBe("#dae9e3");
  });

  it("paleta clara do build (sheet #fff): caixa igual à da paleta com #ffffff — verde-escura", () => {
    const fromBuild = lastPriceTagColors("down", { ...light, sheet: "#fff" });
    const fromTokens = lastPriceTagColors("down", light);
    expect(fromBuild.box).toBe(fromTokens.box);
    expect(fromBuild.arrow).toBe(fromTokens.arrow);
    expect(fromBuild.text).toBe("#fff"); // o branco da folha, escrito curto pelo build
  });
});

