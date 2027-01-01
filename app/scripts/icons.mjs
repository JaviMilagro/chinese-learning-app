// Draws the app's icons into public/icons/: the white tilted card of the
// Vocabulary screens, with a blue character, on their light blue sky
// (docs/account.md §2.2). Run `npm run icons` after a change and look at the
// files. `npm run icons -- --compare <folder>` also draws the versions side by
// side on a light and a dark home screen, into that folder.

import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";

// The one in the app, then the others it was chosen from.
const CHARACTERS = ["中", "汉", "学"];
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

async function shot(html, path, { width, height, scale = 1 }) {
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: scale,
  });
  await page.setContent(html);
  // In the page, so given as text.
  await page.evaluate(`document.fonts.load("100px brush", "中汉学")`);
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
    page_(drawing(CHARACTERS[0], size, card)),
    join(icons, `${name}.png`),
    { width: size, height: size },
  );

const at = process.argv.indexOf("--compare");
if (at > 0) {
  const folder = resolve(process.argv[at + 1] ?? ".");
  mkdirSync(folder, { recursive: true });
  const icon = (character, size, card, shape) =>
    `<div style="width:${String(size)}px;height:${String(size)}px;overflow:hidden;border-radius:${shape}">${drawing(character, size, card).replaceAll('id="', `id="${shape.length}${size}`).replaceAll("url(#", `url(#${shape.length}${size}`)}</div>`;
  const screen = (dark) => `<section class="${dark ? "dark" : "light"}">
<h2>${dark ? "Dark" : "Light"} home screen</h2>
<div class="row">${CHARACTERS.map(
    (character, i) => `<figure>
<b>${"ABC"[i]} · ${character}</b>
${icon(character, 60, 1, "22.4%")}<span>Chinese</span>
${icon(character, 60, 0.8, "50%")}<span>Android</span>
<div class="tabs">${icon(character, 32, 1.22, "4px")}${icon(character, 16, 1.22, "2px")}</div><span>tab</span>
</figure>`,
  ).join("")}</div></section>`;
  await shot(
    page_(
      screen(false) + screen(true),
      `body { width: 390px; font: 12px/1.4 system-ui, sans-serif; }
section { padding: 14px 16px 18px; }
h2 { margin: 0 0 12px; font-size: 13px; }
.light { background: linear-gradient(160deg, #F2D9C8, #C9D6EE); color: #16161A; }
.dark { background: linear-gradient(160deg, #1B1E2E, #05060A); color: #FFFFFF; }
.row { display: flex; justify-content: space-around; }
figure { display: flex; flex-direction: column; align-items: center; gap: 6px; margin: 0; }
.tabs { display: flex; align-items: center; gap: 10px; margin-top: 10px; }`,
    ),
    join(folder, "icon-versions.png"),
    { width: 390, height: 300, scale: 3 },
  );
}
await browser.close();
