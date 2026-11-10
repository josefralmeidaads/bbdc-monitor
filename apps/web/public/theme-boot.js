// Aplica o tema salvo ANTES da primeira pintura (evita piscar um tema para quem escolheu o outro).
// Script clássico servido de 'self' — compatível com CSP sem 'unsafe-inline'.
// Espelha parseThemePreference/resolveTheme de packages/ui/src/theme.ts (mesma chave e padrão "system").
(function () {
  var pref = "system";
  try {
    var stored = window.localStorage.getItem("bbdc.theme");
    if (stored === "light" || stored === "dark" || stored === "system") pref = stored;
  } catch {
    // armazenamento bloqueado: fica o automático
  }
  if (pref === "system") {
    if (window.matchMedia("(prefers-color-scheme: dark)").matches) pref = "dark";
    else if (window.matchMedia("(prefers-color-scheme: light)").matches) pref = "light";
    else {
      var hour = (new Date().getUTCHours() + 24 - 3) % 24; // São Paulo, UTC−3 fixo
      pref = hour >= 18 || hour < 6 ? "dark" : "light";
    }
  }
  document.documentElement.setAttribute("data-theme", pref);
})();
