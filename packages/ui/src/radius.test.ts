import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

// O preset zera os raios do Tailwind (`--radius-*: initial`): `rounded-lg` sem token não gera CSS e o canto fica reto
// (defeito da DataTable, 10/11/2026). Toda classe `rounded-<nome>` usada no código precisa de `--radius-<nome>` em styles.css.
const styles = readFileSync(new URL("./styles.css", import.meta.url), "utf8");
const tokens = new Set([...styles.matchAll(/--radius-([a-z0-9]+):\s*[^;]*\d/g)].map(([, name]) => name));
/** Utilitários do Tailwind que não dependem de token. */
const STATIC = new Set(["full", "none"]);
const SIDES = "(?:t|b|l|r|s|e|tl|tr|bl|br|ss|se|es|ee)-";

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" ? [] : sources(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const root = fileURLToPath(new URL("../../..", import.meta.url));
const files = [join(root, "packages", "ui", "src"), join(root, "apps", "web", "src")].flatMap(sources);

describe("raios do design system", () => {
  it("lê os tokens de raio do preset", () => {
    expect([...tokens].sort()).toEqual(["md", "pill", "sm", "xs"]);
  });

  it("nenhum componente usa classe rounded-* sem token (o canto sairia reto)", () => {
    const pattern = new RegExp(`\\brounded-(?:${SIDES})?([a-z0-9]+)\\b`, "g");
    const missing = files.flatMap((file) =>
      [...readFileSync(file, "utf8").matchAll(pattern)]
        .map(([match, name]) => ({ match, name: name ?? "" }))
        .filter(({ name }) => !tokens.has(name) && !STATIC.has(name))
        .map(({ match }) => `${file.slice(root.length)}: ${match}`),
    );
    expect(missing).toEqual([]);
  });

  it("nem `rounded` sem sufixo nem valor arbitrário `rounded-[…]`: só os tokens do design system", () => {
    const pattern = /(?<![\w-])rounded(?:-(?:tl|tr|bl|br|ss|se|es|ee|t|b|l|r|s|e))?(?:-\[[^\]]*\])?(?![\w-])/g;
    const found = (text: string) => [...text.matchAll(pattern)].map(([match]) => match);
    // O detector pega o que deve e deixa passar os tokens.
    expect(found("rounded rounded-t rounded-[8px] rounded-tl-[3px]")).toEqual(["rounded", "rounded-t", "rounded-[8px]", "rounded-tl-[3px]"]);
    expect(found("rounded-md rounded-t-md rounded-full rounded-pill")).toEqual([]);

    const offenders = files.flatMap((file) => found(readFileSync(file, "utf8")).map((match) => `${file.slice(root.length)}: ${match}`));
    expect(offenders).toEqual([]);
  });
});
