import { describe, expect, it } from "vitest";
import { parseThemePreference, resolveTheme } from "./theme.js";

describe("parseThemePreference", () => {
  it("aceita as três preferências válidas", () => {
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("system")).toBe("system");
  });

  it("cai no escuro (padrão do produto) para valor ausente ou corrompido", () => {
    expect(parseThemePreference(null)).toBe("dark");
    expect(parseThemePreference("")).toBe("dark");
    expect(parseThemePreference("LIGHT")).toBe("dark");
    expect(parseThemePreference(42)).toBe("dark");
  });
});

describe("resolveTheme", () => {
  it("preferência explícita ignora o sistema", () => {
    expect(resolveTheme("dark", true)).toBe("dark");
    expect(resolveTheme("light", false)).toBe("light");
  });

  it("'system' segue o sistema operacional", () => {
    expect(resolveTheme("system", true)).toBe("light");
    expect(resolveTheme("system", false)).toBe("dark");
  });
});
