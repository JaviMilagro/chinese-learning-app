// Part 1 of HSK Speaking in a real browser, which records from a made-up
// microphone (docs/test-me-speaking.md §3.1).

import { expect, test, type Page } from "@playwright/test";
import { fits } from "./fits";
import type { Sent } from "./speaking/main";
import { doubleText } from "./text";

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

// Nothing leaves the screen and no word is broken, narrow and with large text.
const fitsBoth = async (page: Page) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await fits(page);
  }
};

test("a sentence is heard, recorded and sent as text", async ({
  page,
}, info) => {
  await page.goto("/e2e/speaking/index.html");
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name) });
  await fitsBoth(page);
  await shot("ready.png");

  await page.getByRole("button", { name: "Play sentence" }).click();
  const status = page.locator("p[role=status]");
  await expect(status).toHaveText("Recording");
  // The made-up microphone beeps for a tenth of a second, so the level is
  // looked at on every frame.
  await page.waitForFunction(
    () => (document.querySelector("meter")?.value ?? 0) > 0.5,
  );
  await fitsBoth(page);
  await shot("recording.png");
  await expect(page.getByRole("button", { name: "Done" })).toBeFocused();
  // Under half a second would be no answer.
  await expect(page.getByRole("timer")).not.toHaveText("0:10");
  await page.getByRole("button", { name: "Done" }).click();

  await expect(page.getByText("Your answer was not sent.")).toBeVisible();
  await fitsBoth(page);
  await shot("not-sent.png");
  await page.getByRole("button", { name: "Send again" }).click();
  await expect(status).toHaveText("Answer sent");

  const [first, again] = await sent(page);
  expect(first?.size).toBeGreaterThan(0);
  expect(first?.type).toContain("audio/webm");
  expect(again).toEqual(first);

  await page.getByRole("button", { name: "Next sentence" }).click();
  await expect(status).toHaveText("Sentence 2 of 8");
  await expect(status).toBeFocused();
});

test("a microphone taken away while the sentence plays leaves the screen", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    const ask = media.getUserMedia.bind(media);
    media.getUserMedia = async (constraints) => {
      const stream = await ask(constraints);
      Object.assign(window, { stream });
      return stream;
    };
  });
  await page.goto("/e2e/speaking/index.html");
  await page.getByRole("button", { name: "Play sentence" }).click();
  await expect(page.locator("p[role=status]")).toHaveText("Listen");
  // As an unplugged device leaves it: ended, and no event.
  await page.evaluate(() => {
    (window as unknown as { stream: MediaStream }).stream
      .getTracks()
      .forEach((track) => {
        track.stop();
      });
  });
  await expect(page.getByRole("alert")).toHaveText("The microphone stopped.");
  await expect(page.getByRole("alert")).toBeFocused();
  await page.getByRole("button", { name: "Record again" }).click();
  await expect(page.locator("p[role=status]")).toHaveText("Recording");
});

test("with doubled text at 320 px no word is broken while it records", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/e2e/speaking/index.html");
  await page.getByRole("button", { name: "Play sentence" }).click();
  await expect(page.locator("p[role=status]")).toHaveText("Recording");
  await doubleText(page);
  await fits(page);
  await page.screenshot({ path: info.outputPath("large.png") });
});
