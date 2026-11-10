// `pnpm auth:senha` (ticket 19): define ou troca a senha do BBDC Monitor. A senha é digitada só aqui, sem eco,
// nunca vai para arquivo, log ou chat; o banco guarda só o hash Argon2id. Trocar a senha encerra todas as sessões
// e zera a espera de tentativas erradas (é o jeito de destravar o login).
import { apiEnvSchema, loadRootEnvFile, parseEnv } from "@bbdc/config";
import { createDatabase } from "@bbdc/database";
import { hash } from "@node-rs/argon2";

const MIN_LENGTH = 12;

function askHidden(prompt: string): Promise<string> {
  const stdin = process.stdin;
  if (!stdin.isTTY) return Promise.reject(new Error("Rode num terminal interativo: a senha não pode chegar por pipe ou arquivo."));
  process.stdout.write(prompt);
  stdin.setRawMode(true);
  stdin.resume();
  stdin.setEncoding("utf8");
  return new Promise((resolve, reject) => {
    let value = "";
    const finish = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off("data", onData);
      process.stdout.write("\n");
    };
    const onData = (chunk: string) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          finish();
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          finish();
          reject(new Error("Cancelado."));
          return;
        }
        if (char === "\u007f" || char === "\b") value = value.slice(0, -1);
        else value += char;
      }
    };
    stdin.on("data", onData);
  });
}

loadRootEnvFile();
const env = parseEnv(apiEnvSchema);
try {
  console.log("Senha do BBDC Monitor (NÃO é a senha da XP). Mínimo de 12 caracteres; nada aparece enquanto você digita.");
  const first = await askHidden("Nova senha: ");
  if (first.length < MIN_LENGTH) throw new Error(`Curta demais: use pelo menos ${MIN_LENGTH} caracteres.`);
  const second = await askHidden("Repita a senha: ");
  if (first !== second) throw new Error("As duas senhas não conferem. Nada foi alterado.");
  const database = createDatabase({ url: env.DATABASE_URL });
  await database.setPasswordHash(await hash(first), new Date());
  await database.close();
  console.log("Senha gravada (só o hash Argon2id). Todas as sessões abertas foram encerradas; entre de novo no app.");
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
