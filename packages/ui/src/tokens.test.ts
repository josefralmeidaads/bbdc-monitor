import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contrastRatio } from "./contrast.js";

// Lê o tokens.css que o app realmente carrega — não uma cópia dos valores.
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");

type Theme = "dark" | "light";

function readTheme(theme: Theme): Map<string, string> {
  const block = new RegExp(`:root\\[data-theme="${theme}"\\]\\s*\\{([^}]*)\\}`).exec(css)?.[1];
  if (!block) throw new Error(`Bloco do tema ${theme} não encontrado em tokens.css`);
  const colors = new Map<string, string>();
  for (const [, name, value] of block.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6})\s*;/gi)) {
    if (name && value) colors.set(name, value.toLowerCase());
  }
  return colors;
}

const themes: Record<Theme, Map<string, string>> = { dark: readTheme("dark"), light: readTheme("light") };

// Texto (1.4.3, 4,5:1) e componentes não textuais (1.4.11, 3:1).
const surfaces = ["ground", "sheet", "sheet-2"];
const textOnSurfaces = ["ink", "ink-2", "ink-3", "link", "gain", "loss"];
const textPairs: [text: string, background: string][] = [
  ...textOnSurfaces.flatMap((t) => surfaces.map((s): [string, string] => [t, s])),
  ["on-primary", "primary"],
  ["on-ambar", "tarja-ambar"],
  ["on-vermelha", "tarja-vermelha"],
  ["on-preta", "tarja-preta"],
  ["ink", "selection"],
];
// Foco e candles do gráfico (ADR-0011) são marcas não textuais: 3:1 sobre as superfícies.
const nonTextPairs: [mark: string, background: string][] = ["focus", "chart-up", "chart-down"].flatMap((m) => surfaces.map((s): [string, string] => [m, s]));

describe.each(["dark", "light"] as const)("tokens do tema %s", (theme) => {
  const colors = themes[theme];
  const get = (name: string): string => {
    const value = colors.get(name);
    if (!value) throw new Error(`Token --${name} ausente no tema ${theme}`);
    return value;
  };

  it.each(textPairs)("texto --%s sobre --%s tem contraste ≥ 4,5:1", (text, background) => {
    expect(contrastRatio(get(text), get(background))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(nonTextPairs)("anel --%s sobre --%s tem contraste ≥ 3:1", (mark, background) => {
    expect(contrastRatio(get(mark), get(background))).toBeGreaterThanOrEqual(3);
  });
});

describe("paridade entre temas", () => {
  it("claro e escuro definem exatamente as mesmas cores", () => {
    expect([...themes.light.keys()].sort()).toEqual([...themes.dark.keys()].sort());
    expect(themes.dark.size).toBeGreaterThanOrEqual(20);
  });
});
