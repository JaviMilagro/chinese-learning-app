// Part 1 of HSK Speaking in a real browser, which records from a made-up
// microphone (docs/test-me-speaking.md §3.1).

import { expect, test, type Page } from "@playwright/test";
import type { Sent } from "./speaking/main";

test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

const sent = (page: Page) =>
  page.evaluate(() => (window as unknown as { sent: Sent[] }).sent);

const fits = async (page: Page) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
};

test("a sentence is heard, recorded and sent as text", async ({
  page,
}, info) => {
  await page.goto("/e2e/speaking/index.html");
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name) });
  await fits(page);
  await shot("ready.png");

  await page.getByRole("button", { name: "Play sentence" }).click();
  const status = page.locator("p[role=status]");
  await expect(status).toHaveText("Recording");
  // The made-up microphone beeps for a tenth of a second, so the level is
  // looked at on every frame.
  await page.waitForFunction(
    () => (document.querySelector("meter")?.value ?? 0) > 0.5,
  );
  await fits(page);
  await shot("recording.png");
  await page.getByRole("button", { name: "Done" }).click();

  await expect(page.getByText("Your answer was not sent.")).toBeVisible();
  await fits(page);
  await shot("not-sent.png");
  await page.getByRole("button", { name: "Send again" }).click();
  await expect(status).toHaveText("Saved");

  const [first, again] = await sent(page);
  expect(first?.size).toBeGreaterThan(0);
  expect(first?.type).toContain("audio/webm");
  expect(again).toEqual(first);

  await page.getByRole("button", { name: "Next sentence" }).click();
  await expect(page.getByText("2 of 8")).toBeVisible();
});
