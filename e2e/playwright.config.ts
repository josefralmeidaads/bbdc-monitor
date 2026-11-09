import { defineConfig, devices } from "@playwright/test";

// Usa o Google Chrome já instalado (channel "chrome"): nenhum navegador é baixado.
// O ticket 26 amplia este harness (mais viewports, trace/HAR sanitizado em specs/evidence/e2e/).
const baseURL = "http://127.0.0.1:5173";

export default defineConfig({
  testDir: "./tests",
  outputDir: "../test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: [["list"]],
  use: { baseURL, channel: "chrome", trace: "retain-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], channel: "chrome", viewport: { width: 1280, height: 800 } } },
    { name: "mobile", use: { ...devices["Pixel 7"], channel: "chrome" } },
  ],
  webServer: {
    command: "pnpm --filter @bbdc/web dev",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
