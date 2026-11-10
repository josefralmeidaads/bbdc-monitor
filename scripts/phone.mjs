// Abre/fecha o BBDC Monitor para o celular pelo Tailscale (decisão do investidor em 10/11/2026).
// Só o tailnet alcança (nunca `funnel`/internet); HTTPS na porta 8443 para não tocar no serve de outros projetos (443).
// Publica o BUILD (`vite preview` na 4180, CSP estrita), nunca o servidor de dev: o dev entrega /src/** e /@fs/** sem sessão
// (achado ALTO da revisão de segurança do ticket 19). A API precisa estar rodando (`pnpm dev`); o preview só faz proxy de /api.
import { execFileSync, spawn } from "node:child_process";
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const WEB = join(ROOT, "apps", "web");
const PORT = "8443";
const PREVIEW_PORT = 4180; // 4173 é de outro projeto do investidor
const TARGET = `http://127.0.0.1:${PREVIEW_PORT}`;
const STATE_DIR = join(WEB, "node_modules", ".cache", "celular");
const PID_FILE = join(STATE_DIR, "preview.pid");
const LOG_FILE = join(STATE_DIR, "preview.log");

const tailscaleExe = ["C:\\Program Files\\Tailscale\\tailscale.exe", "tailscale"].find((p) => p === "tailscale" || existsSync(p));
const tailscale = (...args) => execFileSync(tailscaleExe, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

/** Linha de comando do processo (Windows): "" se o processo não existe; null se a consulta falhou. */
function commandLineOf(pid) {
  try {
    return execFileSync(
      "powershell.exe",
      ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}").CommandLine`],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    ).trim();
  } catch {
    return null;
  }
}

/**
 * Encerra o preview anterior, só se o PID ainda for o nosso (linha de comando com INVEST_MONITOR e vite preview).
 * "stopped" = encerrado; "none" = não havia preview; "foreign" = o PID guardado hoje é outro processo (não mexe nele);
 * "unknown" = não deu para conferir (o arquivo do PID fica, para tentar de novo).
 */
function stopPreview() {
  if (!existsSync(PID_FILE)) return "none";
  const pid = Number(readFileSync(PID_FILE, "utf8").trim());
  const cmd = Number.isInteger(pid) ? commandLineOf(pid) : "";
  if (cmd === null) return "unknown";
  rmSync(PID_FILE, { force: true });
  if (!cmd) return "none";
  if (!cmd.includes("INVEST_MONITOR") || !cmd.includes("preview")) return "foreign";
  try {
    execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
  } catch {
    /* terminou entre a conferência e o taskkill */
  }
  return "stopped";
}

async function waitForPreview(timeoutMs = 20_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(TARGET, { signal: AbortSignal.timeout(1_000) });
      if (response.ok) return true;
    } catch {
      /* ainda subindo */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

async function on() {
  stopPreview();
  console.log("Gerando o build do web…");
  execFileSync("pnpm", ["--filter", "@bbdc/web", "build"], { cwd: ROOT, stdio: "inherit", shell: true });

  mkdirSync(STATE_DIR, { recursive: true });
  const log = openSync(LOG_FILE, "w");
  const vite = join(WEB, "node_modules", "vite", "bin", "vite.js");
  const args = [vite, "preview", "--configLoader", "runner", "--host", "127.0.0.1", "--port", String(PREVIEW_PORT), "--strictPort"];
  const child = spawn(process.execPath, args, { cwd: WEB, detached: true, windowsHide: true, stdio: ["ignore", log, log] });
  child.unref();
  closeSync(log);
  writeFileSync(PID_FILE, String(child.pid));

  if (!(await waitForPreview())) {
    stopPreview();
    throw new Error(`o preview não respondeu em ${TARGET} (veja ${LOG_FILE}; porta ${PREVIEW_PORT} ocupada?)`);
  }
  try {
    tailscale("serve", "--bg", `--https=${PORT}`, TARGET);
  } catch (error) {
    stopPreview(); // sem serve, o preview ficaria órfão na 4180
    throw error;
  }
  const dns = JSON.parse(tailscale("status", "--json")).Self.DNSName.replace(/\.$/, "");
  console.log(`No celular (Tailscale ligado, mesma conta): https://${dns}:${PORT}`);
  console.log("Servindo o build (código novo só depois de rodar pnpm celular de novo). A API precisa estar rodando (pnpm dev).");
  console.log("Para fechar: pnpm celular:off");
}

function off() {
  let served = "desligada";
  try {
    tailscale("serve", `--https=${PORT}`, "off");
  } catch (error) {
    const detail = String(error.stderr || error.message).trim();
    // Já estava desligada: não é erro.
    if (!detail.includes("does not exist")) {
      served = "falhou ao desligar (confira com tailscale serve status)";
      console.error(`Tailscale: ${detail}`);
    } else served = "já estava desligada";
  }
  const preview = {
    stopped: "encerrado",
    none: "já não estava rodando",
    foreign: `o PID guardado não é mais o preview (nada encerrado; confira a porta ${PREVIEW_PORT})`,
    unknown: "não deu para conferir o processo (rode pnpm celular:off de novo)",
  }[stopPreview()];
  console.log(`Celular: porta ${PORT} do Tailscale ${served}; preview ${preview}.`);
}

const mode = process.argv[2];
try {
  if (mode === "off") off();
  else if (mode === "on") await on();
  else {
    console.error("uso: node scripts/phone.mjs on|off");
    process.exit(2);
  }
} catch (error) {
  console.error(`Celular falhou: ${error.stderr || error.message}`);
  process.exit(1);
}
