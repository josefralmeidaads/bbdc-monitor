// Abre/fecha o BBDC Monitor para o celular pelo Tailscale (decisão do investidor em 10/11/2026).
// Só o tailnet alcança (nunca `funnel`/internet); HTTPS na porta 8443 para não tocar no serve de outros projetos (443).
// O app ainda não tem login (ticket 19): ligue só quando for usar e desligue depois (`pnpm celular:off`).
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const PORT = "8443";
const TARGET = "http://127.0.0.1:5173";
const exe = ["C:\\Program Files\\Tailscale\\tailscale.exe", "tailscale"].find((p) => p === "tailscale" || existsSync(p));
const run = (...args) => execFileSync(exe, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const mode = process.argv[2];
try {
  if (mode === "off") {
    run("serve", `--https=${PORT}`, "off");
    console.log(`Celular desligado: a porta ${PORT} do Tailscale não aponta mais para o BBDC Monitor.`);
  } else if (mode === "on") {
    run("serve", "--bg", `--https=${PORT}`, TARGET);
    const dns = JSON.parse(run("status", "--json")).Self.DNSName.replace(/\.$/, "");
    console.log(`No celular (Tailscale ligado, mesma conta): https://${dns}:${PORT}`);
    console.log("O pnpm dev precisa estar rodando. Para fechar: pnpm celular:off");
  } else {
    console.error("uso: node scripts/phone.mjs on|off");
    process.exit(2);
  }
} catch (error) {
  console.error(`Tailscale falhou: ${error.stderr || error.message}`);
  process.exit(1);
}
