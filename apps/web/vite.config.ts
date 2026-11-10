import { PERMISSIONS_POLICY, apiAddressEnvSchema, loadRootEnvFile, parseEnv } from "@bbdc/config";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Mesmo .env e mesmo schema da API: se API_PORT mudar, o proxy acompanha.
loadRootEnvFile();
const api = parseEnv(apiAddressEnvSchema);

/**
 * CSP da página (ticket 19, spec 080): tudo da própria origem, nada embutível, nenhum plugin.
 * Build/preview é estrita; o dev do Vite injeta scripts e estilos inline (React Refresh, HMR) e usa websocket,
 * então só o dev libera `'unsafe-inline'` e `ws:`/`wss:`.
 */
function contentSecurityPolicy(mode: "dev" | "build"): string {
  const inline = mode === "dev" ? " 'unsafe-inline'" : "";
  return [
    "default-src 'self'",
    `script-src 'self'${inline}`,
    `style-src 'self'${inline}`,
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${mode === "dev" ? " ws: wss:" : ""}`,
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const pageHeaders = (mode: "dev" | "build") => ({
  "content-security-policy": contentSecurityPolicy(mode),
  "x-content-type-options": "nosniff",
  "referrer-policy": "no-referrer",
  "permissions-policy": PERMISSIONS_POLICY,
});

// `/api` vai para a API local, tanto no dev quanto no preview do celular (sem mudar o Host: CSRF/cookie ficam na mesma origem).
const apiProxy = { "/api": { target: `http://${api.API_HOST}:${api.API_PORT}`, changeOrigin: false } };

// Celular via `tailscale serve` (pnpm celular): o Host chega como <máquina>.<tailnet>.ts.net. Continua escutando só em 127.0.0.1.
const allowedHosts = [".ts.net"];

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    allowedHosts,
    proxy: apiProxy,
    headers: pageHeaders("dev"),
  },
  // Build servido ao celular por `pnpm celular` (porta 4180 fixada no script); CSP estrita.
  preview: { allowedHosts, proxy: apiProxy, headers: pageHeaders("build") },
});
