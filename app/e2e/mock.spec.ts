// A mock in a real browser, on a made-up paper (e2e/exams). The database is
// answered here: no real project is touched.

import { expect, test, type Page } from "@playwright/test";
import { signedIn } from "./learner";
import { settle } from "./settle";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });
// The first status is the recording's; each option has one of its own.
const status = (page: Page) => page.getByRole("status").first();
const fits = async (page: Page) => {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
};

for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const)
  test(`Listening plays by itself and goes on, at ${String(width)}px`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height });
    await signedIn(context);
    await page.clock.install();
    await page.goto("/test/mock/full");
    await button(page, "Start Listening").click();

    // The recording is real: it starts, and ends, without a touch.
    await expect(status(page)).toHaveText("Playing 1 of 2");
    await button(page, "Picture B").click();
    await expect(button(page, "Picture B")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await fits(page);
    await page.screenshot({
      path: info.outputPath("pictures.png"),
      fullPage: true,
    });
    // The three pictures are seen without scrolling.
    const last = await button(page, "Picture C").boundingBox();
    expect((last?.y ?? height) + (last?.height ?? 0)).toBeLessThanOrEqual(
      height,
    );
    await expect(status(page)).toHaveText("Pause");
    await page.clock.runFor(6_000);
    await expect(status(page)).toContainText("Answer now");

    // A reload returns to the same item, its window still running.
    await page.reload();
    await expect(status(page)).toContainText("Answer now");
    await expect(button(page, "Picture B")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.clock.fastForward(16_000);
    await expect(page.getByText("第 2 / 2 题")).toBeVisible();
    // After a reload the browser may want a tap before it plays.
    await expect(status(page)).toHaveText(/Playing 1 of 2|Ready|Paused/);
    await fits(page);
    await page.screenshot({
      path: info.outputPath("replies.png"),
      fullPage: true,
    });

    await button(page, "Leave the mock").click();
    await settle(page);
    await button(page, "Leave").last().click();
    await expect(page).toHaveURL(/\/test\?tab=mock$/);
  });

test("only the tab that opened the mock last has it", async ({
  page,
  context,
}) => {
  await signedIn(context);
  await page.goto("/test/mock/full");
  await button(page, "Start Listening").click();
  await button(page, "Picture B").click();

  const second = await context.newPage();
  await second.goto("/test/mock/full");
  await expect(button(second, "Picture B")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const moved = (tab: Page) =>
    tab.getByRole("heading", { name: "Open in another tab" });
  await expect(moved(page)).toBeVisible();
  await button(second, "Picture C").click();

  // Taken back, with what the other tab answered.
  await button(page, "Continue here").click();
  await expect(button(page, "Picture C")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(moved(second)).toBeVisible();
});
