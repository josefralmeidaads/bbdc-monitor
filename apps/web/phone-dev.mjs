// Celular dentro do `pnpm dev` (decisão do investidor em 10/11/2026: um comando só). Só o tailnet do investidor alcança
// (nunca `funnel`/internet), HTTPS na 8443 para não tocar nos serves de outros projetos (443, Funnel 10000).
// Serve o BUILD (`vite build --watch` + `vite preview` na 4180, CSP estrita), nunca o dev: o dev entrega /src/** e /@fs/**
// (achado ALTO do ticket 19; ADR-0012). Nunca derruba web/API/worker: qualquer falha aqui só avisa e fica ociosa.
// Ctrl+C desliga a 8443 do Tailscale e encerra o build e o preview. `PHONE_ENABLED=false` no .env desliga tudo isto.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readFileSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = dirname(fileURLToPath(import.meta.url));
const ROOT = join(WEB, "..", "..");
const HTTPS_PORT = "8443";
const PREVIEW_PORT = 4180; // 4173 é de outro projeto do investidor
const TARGET = `http://127.0.0.1:${PREVIEW_PORT}`;
const VITE = join(WEB, "node_modules", "vite", "bin", "vite.js");
const INDEX = join(WEB, "dist", "index.html");
/** Preview solto deixado pelo antigo `pnpm celular` (antes de 10/11/2026). */
const LEGACY_PID_FILE = join(WEB, "node_modules", ".cache", "celular", "preview.pid");
// Mesmos valores que o `z.stringbool` entende como falso (igual ao MT5_ENABLED em apps/mt5-bridge/dev.mjs).
const DISABLED = new Set(["false", "0", "no", "n", "off", "disabled"]);

const rootEnv = join(ROOT, ".env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const say = (message) => console.log(`[celular] ${message}`);
const warn = (message) => console.warn(`[celular] ⚠ ${message}`);

const tailscaleExe = ["C:\\Program Files\\Tailscale\\tailscale.exe", "/usr/bin/tailscale", "/usr/local/bin/tailscale"].find((p) => existsSync(p)) ?? null;
const tailscale = (...args) => execFileSync(tailscaleExe, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

/** Mantém a tarefa persistente do Turborepo viva sem fazer nada até o Ctrl+C. */
function idle() {
  const timer = setInterval(() => undefined, 1 << 30);
  const end = () => {
    clearInterval(timer);
    process.exit(0);
  };
  process.once("SIGINT", end);
  process.once("SIGTERM", end);
}

function killTree(pid) {
  try {
    if (process.platform === "win32") execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
    else process.kill(pid);
  } catch {
    /* já terminou */
  }
}

/** Encerra o preview do antigo `pnpm celular`, só se o PID ainda for dele (linha de comando com INVEST_MONITOR e preview). */
function stopLegacyPreview() {
  if (!existsSync(LEGACY_PID_FILE)) return;
  const pid = Number(readFileSync(LEGACY_PID_FILE, "utf8").trim());
  rmSync(LEGACY_PID_FILE, { force: true });
  if (!Number.isInteger(pid) || process.platform !== "win32") return;
  let cmd;
  try {
    cmd = execFileSync("powershell.exe", ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return;
  }
  if (cmd.includes("INVEST_MONITOR") && cmd.includes("preview")) killTree(pid);
}

async function waitFor(check, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

const previewUp = async () => {
  try {
    return (await fetch(TARGET, { signal: AbortSignal.timeout(1_000) })).ok;
  } catch {
    return false;
  }
};

async function main() {
  if (DISABLED.has((process.env.PHONE_ENABLED ?? "").trim().toLowerCase())) {
    say("desligado (PHONE_ENABLED no .env): só o PC.");
    return idle();
  }
  if (!tailscaleExe) {
    warn("Tailscale não encontrado: o celular fica de fora; o PC segue normal.");
    return idle();
  }

  stopLegacyPreview();
  const children = [];
  let stopping = false;
  const stop = () => {
    if (stopping) return;
    stopping = true;
    try {
      tailscale("serve", `--https=${HTTPS_PORT}`, "off");
    } catch {
      /* já estava desligada */
    }
    for (const child of children) if (child.exitCode === null) killTree(child.pid);
    process.exit(0);
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  const run = (name, args) => {
    const child = spawn(process.execPath, [VITE, ...args, "--configLoader", "runner"], { cwd: WEB, stdio: "inherit", windowsHide: true });
    children.push(child);
    child.on("exit", (code) => {
      if (!stopping) warn(`${name} saiu (código ${code ?? "?"}); o PC segue normal. Reinicie o pnpm dev para o celular voltar.`);
    });
    return child;
  };

  // Build com watch: cada mudança no código refaz o dist e o celular recebe no próximo F5 (sem comando extra).
  const startedAt = Date.now();
  run("build", ["build", "--watch", "--logLevel", "warn"]);
  const built = await waitFor(() => existsSync(INDEX) && statSync(INDEX).mtimeMs >= startedAt - 1_000, 120_000);
  if (!built) {
    warn("o primeiro build não terminou em 2 min; o celular fica de fora.");
    return idle();
  }

  if (await previewUp()) {
    warn(`a porta ${PREVIEW_PORT} já está ocupada por outro processo; o celular fica de fora (feche-o e reinicie o pnpm dev).`);
    return idle();
  }
  run("preview", ["preview", "--host", "127.0.0.1", "--port", String(PREVIEW_PORT), "--strictPort"]);
  if (!(await waitFor(previewUp, 20_000))) {
    warn(`o preview não respondeu em ${TARGET}; o celular fica de fora.`);
    return idle();
  }

  try {
    tailscale("serve", "--bg", `--https=${HTTPS_PORT}`, TARGET);
    const dns = JSON.parse(tailscale("status", "--json")).Self.DNSName.replace(/\.$/, "");
    say(`no celular (Tailscale ligado, mesma conta): https://${dns}:${HTTPS_PORT} — só o seu tailnet; Ctrl+C desliga.`);
  } catch (error) {
    warn(`Tailscale recusou o serve (${String(error.stderr || error.message).trim()}); o celular fica de fora.`);
  }
}

await main();
