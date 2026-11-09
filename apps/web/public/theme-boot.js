// Aplica o tema salvo ANTES da primeira pintura (evita piscar o escuro para quem escolheu claro).
// Script clássico servido de 'self' — compatível com CSP sem 'unsafe-inline'.
// Espelha parseThemePreference/resolveTheme de packages/ui/src/theme.ts (mesma chave e padrão).
(function () {
  var pref = "dark";
  try {
    var stored = window.localStorage.getItem("bbdc.theme");
    if (stored === "light" || stored === "system") pref = stored;
  } catch {
    // armazenamento bloqueado: fica o padrão escuro
  }
  if (pref === "system") pref = window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", pref);
})();
