// Gera os ícones do PWA a partir de apps/web/public/favicon.svg (selo JFA, ADR-0009). Rodar de dentro de e2e/:
//   node brand-icons.mjs
// Usa o Chrome instalado (Playwright) para rasterizar; o .ico leva um PNG 32×32 dentro (formato aceito desde o Windows Vista).
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const publicDir = fileURLToPath(new URL("../apps/web/public/", import.meta.url));
const svg = readFileSync(`${publicDir}favicon.svg`, "utf8");
// Sem cantos (a Apple e o Android arredondam sozinhos); maskable: letras dentro da zona segura (80% central).
const square = svg.replace('rx="14"', 'rx="0"');
const maskable = square.replace('<g fill="none"', '<g transform="translate(6.4 6.4) scale(0.8)" fill="none"');

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage();
async function png(source, size) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${source.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body></html>`);
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}

const outputs = [
  ["icon-192.png", svg, 192],
  ["icon-512.png", svg, 512],
  ["icon-maskable-512.png", maskable, 512],
  ["apple-touch-icon.png", square, 180],
];
for (const [name, source, size] of outputs) writeFileSync(`${publicDir}${name}`, await png(source, size));

const ico32 = await png(svg, 32);
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); // reservado
header.writeUInt16LE(1, 2); // tipo: ícone
header.writeUInt16LE(1, 4); // 1 imagem
header.writeUInt8(32, 6); // largura
header.writeUInt8(32, 7); // altura
header.writeUInt8(0, 8); // sem paleta
header.writeUInt8(0, 9);
header.writeUInt16LE(1, 10); // planos
header.writeUInt16LE(32, 12); // bits por pixel
header.writeUInt32LE(ico32.length, 14);
header.writeUInt32LE(22, 18); // deslocamento da imagem
writeFileSync(`${publicDir}favicon.ico`, Buffer.concat([header, ico32]));

await browser.close();
console.log(`ícones gerados em ${publicDir}`);
