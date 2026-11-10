// `pnpm dev` da ponte MT5 (ADR-0010). Nunca derruba os outros serviços: sem ponte, explica o motivo e
// fica ocioso até o Ctrl+C (tarefa persistente do Turborepo não termina sozinha).
// MT5 é a fonte padrão: sobe `bridge.py` do venv e repassa o Ctrl+C, salvo MT5_ENABLED desligado no .env
// (mesmos valores que o `z.stringbool` do worker entende como falso).
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { connect } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const DISABLED = new Set(["false", "0", "no", "n", "off", "disabled"]);
const rootEnv = join(here, "..", "..", ".env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

/** Mantém a tarefa viva sem fazer nada até Ctrl+C. */
function idle() {
  const timer = setInterval(() => undefined, 1 << 30);
  const end = () => {
    clearInterval(timer);
    process.exit(0);
  };
  process.once("SIGINT", end);
  process.once("SIGTERM", end);
}

function portInUse(port) {
  return new Promise((resolve) => {
    const socket = connect({ host: "127.0.0.1", port, timeout: 800 });
    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("timeout", () => {
      socket.destroy();
      resolve(false);
    });
    socket.once("error", () => resolve(false));
  });
}

async function main() {
  if (DISABLED.has((process.env.MT5_ENABLED ?? "").trim().toLowerCase())) {
    console.log("MT5 desligado (MT5_ENABLED no .env): ponte não iniciada; o app fica só com a última cotação gravada.");
    return idle();
  }

  const python = join(here, ".venv", process.platform === "win32" ? "Scripts\\python.exe" : "bin/python");
  if (!existsSync(python)) {
    console.warn("⚠ Ambiente Python da ponte não encontrado. Rode uma vez: pnpm mt5:setup  (sem a ponte, o app fica só com a última cotação gravada).");
    return idle();
  }

  const port = Number(new URL(process.env.MT5_BRIDGE_URL ?? "http://127.0.0.1:3340").port || 3340);
  if (await portInUse(port)) {
    console.log(`Ponte MT5 já está rodando em 127.0.0.1:${port} (outro terminal): nada a fazer aqui.`);
    return idle();
  }

  const child = spawn(python, ["-u", join(here, "bridge.py")], {
    stdio: "inherit",
    env: { ...process.env, MT5_BRIDGE_PORT: String(port) },
  });
  let stopping = false;
  const stop = () => {
    stopping = true;
    if (!child.killed) child.kill();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  child.on("exit", (code) => {
    if (stopping) process.exit(0);
    // Queda da ponte não derruba web/API/worker: o worker avisa no /health.
    console.warn(`⚠ Ponte MT5 saiu (código ${code ?? "?"}); a Início avisa “MT5 sem resposta”. Reinicie o pnpm dev para tentar de novo.`);
    idle();
  });
}

await main();
