import { useCallback, useEffect, useState } from "react";

export type ThemePreference = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

/** Mesma chave lida por `apps/web/public/theme-boot.js` antes da primeira pintura. */
export const THEME_STORAGE_KEY = "bbdc.theme";
export const DEFAULT_THEME: ThemePreference = "dark";

const PREFERENCES: readonly ThemePreference[] = ["dark", "light", "system"];
const LIGHT_QUERY = "(prefers-color-scheme: light)";

export function parseThemePreference(raw: unknown): ThemePreference {
  return PREFERENCES.find((p) => p === raw) ?? DEFAULT_THEME;
}

export function resolveTheme(preference: ThemePreference, systemPrefersLight: boolean): ResolvedTheme {
  if (preference === "system") return systemPrefersLight ? "light" : "dark";
  return preference;
}

function readStored(): ThemePreference {
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME; // armazenamento bloqueado (aba privada): segue com o padrão
  }
}

function applyTheme(theme: ResolvedTheme): void {
  const root = document.documentElement;
  root.dataset.theme = theme;
  // Barra de status do iPhone/Android acompanha o fundo do tema.
  const ground = getComputedStyle(root).getPropertyValue("--ground").trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", ground);
}

/** Preferência de tema do aparelho (não vai para o servidor: é conforto, não dado do plano). */
export function useThemePreference(): [ThemePreference, (next: ThemePreference) => void] {
  const [preference, setPreference] = useState<ThemePreference>(readStored);

  useEffect(() => {
    const media = window.matchMedia(LIGHT_QUERY);
    const sync = () => applyTheme(resolveTheme(preference, media.matches));
    sync();
    if (preference !== "system") return;
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [preference]);

  const choose = useCallback((next: ThemePreference) => {
    setPreference(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // sem armazenamento: o tema vale só para esta sessão
    }
  }, []);

  return [preference, choose];
}
