import { describe, expect, it } from "vitest";
import { parseThemePreference, resolveTheme } from "./theme.js";

const sp = (time: string) => new Date(`2026-11-10T${time}:00.000-03:00`);

describe("parseThemePreference", () => {
  it("aceita as três preferências válidas", () => {
    expect(parseThemePreference("dark")).toBe("dark");
    expect(parseThemePreference("light")).toBe("light");
    expect(parseThemePreference("system")).toBe("system");
  });

  it("cai no automático (padrão desde 10/11/2026) para valor ausente ou corrompido", () => {
    expect(parseThemePreference(null)).toBe("system");
    expect(parseThemePreference("")).toBe("system");
    expect(parseThemePreference("LIGHT")).toBe("system");
    expect(parseThemePreference(42)).toBe("system");
  });
});

describe("resolveTheme", () => {
  it("preferência explícita ignora o sistema e o horário", () => {
    expect(resolveTheme("dark", "light", sp("12:00"))).toBe("dark");
    expect(resolveTheme("light", "dark", sp("23:00"))).toBe("light");
  });

  it("'system' segue o sistema operacional quando ele informa", () => {
    expect(resolveTheme("system", "light", sp("23:00"))).toBe("light");
    expect(resolveTheme("system", "dark", sp("12:00"))).toBe("dark");
  });

  it.each([
    ["05:59", "dark"],
    ["06:00", "light"],
    ["17:59", "light"],
    ["18:00", "dark"],
    ["23:30", "dark"],
  ] as const)("sem tema do sistema, vai pelo horário de São Paulo: %s ⇒ %s", (time, theme) => {
    expect(resolveTheme("system", null, sp(time))).toBe(theme);
  });
});
