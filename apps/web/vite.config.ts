import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const apiTarget = `http://${process.env.API_HOST ?? "127.0.0.1"}:${process.env.API_PORT ?? "3333"}`;

export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: { "/api": { target: apiTarget, changeOrigin: false } },
  },
});
