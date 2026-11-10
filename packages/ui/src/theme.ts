import { useCallback, useEffect, useState } from "react";

export type ThemePreference = "dark" | "light" | "system";
export type ResolvedTheme = "dark" | "light";

/** Mesma chave lida por `apps/web/public/theme-boot.js` antes da primeira pintura. */
export const THEME_STORAGE_KEY = "bbdc.theme";
/** Padrão desde 10/11/2026 (investidor): acompanha o aparelho; sem tema do aparelho, o horário. */
export const DEFAULT_THEME: ThemePreference = "system";
/** Tema que o sistema operacional informa, ou `null` quando não informa nenhum. */
export type SystemTheme = ResolvedTheme | null;

const PREFERENCES: readonly ThemePreference[] = ["dark", "light", "system"];
const LIGHT_QUERY = "(prefers-color-scheme: light)";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Escuro das 18h às 6h no relógio de São Paulo (UTC−3 fixo). */
function themeByHour(now: Date): ResolvedTheme {
  const hour = (now.getUTCHours() + 24 - 3) % 24;
  return hour >= 18 || hour < 6 ? "dark" : "light";
}

export function parseThemePreference(raw: unknown): ThemePreference {
  return PREFERENCES.find((p) => p === raw) ?? DEFAULT_THEME;
}

export function resolveTheme(preference: ThemePreference, system: SystemTheme, now: Date = new Date()): ResolvedTheme {
  if (preference !== "system") return preference;
  return system ?? themeByHour(now);
}

function readSystemTheme(): SystemTheme {
  if (window.matchMedia(DARK_QUERY).matches) return "dark";
  if (window.matchMedia(LIGHT_QUERY).matches) return "light";
  return null;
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
    const sync = () => applyTheme(resolveTheme(preference, readSystemTheme()));
    sync();
    if (preference !== "system") return;
    media.addEventListener("change", sync);
    // Sem tema do aparelho, o horário decide: reavalia a cada 5 min (troca às 6h e às 18h).
    const timer = window.setInterval(sync, 5 * 60_000);
    return () => {
      media.removeEventListener("change", sync);
      window.clearInterval(timer);
    };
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
