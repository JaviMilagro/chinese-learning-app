// A server that sleeps (docs/contracts/app.md, A server that sleeps): GET
// /health is not answered until the test wakes it.

import { expect, type BrowserContext, type Page } from "@playwright/test";
import { fits } from "./fits";

export const WAKING = "Waking up the service. This can take a minute.";

export async function asleep(context: BrowserContext, open: string[]) {
  let wake: () => void = () => undefined;
  const woken = new Promise<void>((done) => {
    wake = done;
  });
  await context.route("https://api.test/health", async (route) => {
    await woken;
    await route.fulfill({
      json: { ok: true, open },
      headers: { "access-control-allow-origin": "*" },
    });
  });
  return wake;
}

// The waiting as a learner sees it, on a phone and on the narrowest one.
export async function saysWaking(page: Page, name: string) {
  const line = page.getByText(WAKING);
  for (const width of [390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    await expect(line).toBeVisible();
    await fits(page);
    await page.screenshot({
      path: `test-results/waking/${name}-${String(width)}.png`,
    });
  }
}
