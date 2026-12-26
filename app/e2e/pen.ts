// Writes a character in the writing box, stroke by stroke. Used by tests only.

import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

// Where the strokes of `char` run on the screen: the writer's own mapping of
// the stroke data into its box.
export async function strokesOnScreen(page: Page, char: string) {
  const { medians } = JSON.parse(
    readFileSync(`../data/strokes/${char}.json`, "utf8"),
  ) as { medians: [number, number][][] };
  const writer = page.locator("svg:has(> defs)");
  await expect(writer).toBeVisible();
  await writer.scrollIntoViewIfNeeded();
  const box = await writer.boundingBox();
  if (!box) throw new Error("no writing box");
  const pad = box.width * 0.075;
  const scale = (box.width - 2 * pad) / 1024;
  return medians.map((median) =>
    median.map(([x, y]) => ({
      x: box.x + pad + x * scale,
      y: box.y + box.width - pad - (y + 124) * scale,
    })),
  );
}

export async function write(page: Page, char: string) {
  for (const [first, ...rest] of await strokesOnScreen(page, char)) {
    if (!first) continue;
    await page.mouse.move(first.x, first.y);
    await page.mouse.down();
    for (const point of rest)
      await page.mouse.move(point.x, point.y, { steps: 4 });
    await page.mouse.up();
  }
}
