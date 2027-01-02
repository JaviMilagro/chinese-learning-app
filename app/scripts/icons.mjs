// Draws the app's icons into public/icons/: the white tilted card of the
// Vocabulary screens, with a blue character, on their light blue sky
// (docs/account.md §2.2). Run `npm run icons` after a change and look at the
// files.

import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const CHARACTER = "中";
const ROOT = resolve(import.meta.dirname, "..");
const FONT = readFileSync(
  join(
    ROOT,
    "node_modules/@fontsource/ma-shan-zheng/files",
    "ma-shan-zheng-chinese-simplified-400-normal.woff2",
  ),
).toString("base64");

// Vocabulary's colours in src/lib/theme.ts.
const SKY = ["#EAF6FF", "#CFE6FA"];
const BLUE = "#2F7CC4";

// The icon as a 512 square that fills its box. `card` scales the two cards:
// larger for a small favicon, smaller where a phone cuts the corners off.
function drawing(character, size, card = 1) {
  const box = (w, h) =>
    `x="${String(256 - w / 2)}" y="${String(256 - h / 2)}" width="${String(w)}" height="${String(h)}" rx="56"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${String(size)}" height="${String(size)}" viewBox="0 0 512 512">
<defs>
  <linearGradient id="sky" x1="0.65" y1="0" x2="0.35" y2="1">
    <stop stop-color="${SKY[0]}"/><stop offset="1" stop-color="${SKY[1]}"/>
  </linearGradient>
  <filter id="float" x="-30%" y="-30%" width="160%" height="170%">
    <feDropShadow dx="0" dy="14" stdDeviation="16" flood-color="${BLUE}" flood-opacity="0.28"/>
  </filter>
</defs>
<rect width="512" height="512" fill="url(#sky)"/>
<g transform="translate(256 256) scale(${String(card)}) translate(-256 -256)">
  <rect ${box(308, 372)} transform="rotate(11 256 256)" fill="#FFFFFF" opacity="0.6"/>
  <g transform="rotate(-6 256 256)">
    <rect ${box(320, 384)} fill="#FFFFFF" filter="url(#float)"/>
    <text x="256" y="262" font-family="brush" font-size="280" text-anchor="middle" dominant-baseline="central" fill="${BLUE}">${character}</text>
  </g>
</g>
</svg>`;
}

const page_ = (
  body,
  style = "",
) => `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: brush; src: url(data:font/woff2;base64,${FONT}); }
body { margin: 0; } svg { display: block; } ${style}
</style>${body}`;

const browser = await chromium.launch({
  channel: process.env.CI ? "chromium" : "msedge",
});

async function shot(html, path, size) {
  const page = await browser.newPage({
    viewport: { width: size, height: size },
  });
  await page.setContent(html);
  // In the page, so given as text.
  await page.evaluate(`document.fonts.load("100px brush", "${CHARACTER}")`);
  await page.screenshot({ path, fullPage: true });
  await page.close();
}

const icons = join(ROOT, "public/icons");
mkdirSync(icons, { recursive: true });
for (const [name, size, card] of [
  ["favicon-32", 32, 1.22],
  ["favicon-48", 48, 1.18],
  ["apple-touch-icon", 180, 1],
  ["icon-192", 192, 1],
  ["icon-512", 512, 1],
  // Everything in the middle 80%, which every shape of Android keeps.
  ["maskable-512", 512, 0.8],
])
  await shot(
    page_(drawing(CHARACTER, size, card)),
    join(icons, `${name}.png`),
    size,
  );

await browser.close();
