// A whole short practice of HSK Speaking in a real browser, with a made-up
// microphone and a clock that can be moved (docs/test-me-speaking.md §1, §2).

import { expect, test, type Page } from "@playwright/test";
import { fits } from "./fits";

test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

const press = (page: Page, name: string) =>
  page.getByRole("button", { name }).click();
const status = (page: Page) => page.locator("p[role=status]");
const step = (page: Page) => page.locator('[aria-current="step"]');

// Records for a moment of real time: the recorder's own clock cannot be moved.
const speak = async (page: Page) => {
  await expect(status(page)).toHaveText("Recording");
  await page.waitForTimeout(1200);
};

// The answer is over. A recording without one of the made-up microphone's
// beeps is rightly called quiet, and is sent all the same.
const sent = async (page: Page) => {
  const quiet = page.getByRole("button", { name: "Send it anyway" });
  const trouble = page.getByRole("alert");
  await expect(
    status(page).filter({ hasText: "Answer sent" }).or(trouble),
  ).toBeVisible();
  if (await quiet.isVisible()) await quiet.click();
};

const start = async (page: Page, width: number) => {
  await page.setViewportSize({ width, height: 844 });
  await page.clock.install();
  await page.goto("/e2e/speaking/index.html");
  await expect(
    page.getByText("Reloading the page loses this practice."),
  ).toBeVisible();
  await fits(page);
  await press(page, "Start");
};

for (const width of [390, 320]) {
  test(`three parts in a row, then the feedback, ${String(width)} px`, async ({
    page,
  }, info) => {
    await start(page, width);
    await expect(step(page)).toHaveText("Part 1: Listen & repeat");
    await fits(page);
    await page.screenshot({ path: info.outputPath("part1.png") });

    // The harness fails the first sending: that sentence is skipped.
    await press(page, "Play sentence");
    await speak(page);
    await press(page, "Done");
    await sent(page);
    await expect(page.getByText("Your answer was not sent.")).toBeVisible();
    await press(page, "Skip this sentence");
    await press(page, "Play sentence");
    await speak(page);
    await press(page, "Done");
    await sent(page);
    await press(page, "Finish part 1");

    await expect(step(page)).toHaveText("Part 2: Describe a picture");
    await press(page, "Start recording");
    await speak(page);
    await press(page, "Done");
    await sent(page);
    await press(page, "Finish part 2");

    await expect(step(page)).toHaveText("Part 3: Answer questions");
    await fits(page);
    await page.screenshot({ path: info.outputPath("part3.png") });
    // Three minutes to prepare, and the answer begins with no tap.
    await page.clock.fastForward("03:00");
    await speak(page);
    await page.clock.fastForward("01:30");
    await sent(page);
    await press(page, "Finish part 3");
    await expect(
      page.getByText("Feedback on hsk3-1/S1/2 hsk3-1/S2/1 hsk3-1/S3/1"),
    ).toBeVisible();
  });

  test(`the browser's Back asks once, ${String(width)} px`, async ({
    page,
  }, info) => {
    await start(page, width);
    await page.goBack();
    const asked = page.getByRole("dialog", { name: "Leave this practice?" });
    await expect(asked).toBeVisible();
    await fits(page);
    await page.screenshot({ path: info.outputPath("leave.png") });
    // Back again closes the question, as with any dialog.
    await page.goBack();
    await expect(asked).toBeHidden();
    await expect(step(page)).toHaveText("Part 1: Listen & repeat");
    await page.goBack();
    await press(page, "Cancel");
    await expect(step(page)).toHaveText("Part 1: Listen & repeat");
    await page.goBack();
    await expect(asked).toBeVisible();
    // The answer takes no press made before it could be read.
    await page.clock.runFor(1000);
    await press(page, "Leave");
    await expect(page.getByText("Left")).toBeVisible();
  });
}
