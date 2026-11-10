import { apiAddressEnvSchema, loadRootEnvFile, parseEnv } from "@bbdc/config";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Mesmo .env e mesmo schema da API: se API_PORT mudar, o proxy acompanha.
loadRootEnvFile();
const api = parseEnv(apiAddressEnvSchema);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    // Celular via `tailscale serve` (pnpm celular): o Host chega como <máquina>.<tailnet>.ts.net. Continua escutando só em 127.0.0.1.
    allowedHosts: [".ts.net"],
    proxy: { "/api": { target: `http://${api.API_HOST}:${api.API_PORT}`, changeOrigin: false } },
  },
});
