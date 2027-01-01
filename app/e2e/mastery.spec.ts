// A level's whole path, from words marked as known to "Ready for the mock"
// (docs/vocabulary.md 5.1), and its screens at 320 wide with larger text.

import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { keepReviews } from "./reviews";

// The words of HSK 2 alone, which Today and Ready count.
const OWN = (
  JSON.parse(
    readFileSync("../data/content/words/hsk2.json", "utf8"),
  ) as unknown[]
).length;
const NEEDED = Math.ceil((OWN * 9) / 10);

const tiles = (page: Page) =>
  page.getByRole("group", { name: "Words" }).getByRole("button");

// The browser's own text size, as its settings change it.
async function textSize(page: Page, pixels: number) {
  const browser = await page.context().newCDPSession(page);
  await browser.send("Page.enable");
  await browser.send("Page.setFontSizes", { fontSizes: { standard: pixels } });
}

test("words marked as known reach 90 %, and Ready shows once", async ({
  context,
  page,
}) => {
  test.slow();
  // HSK 3 is still locked.
  await signedIn(context, "Ana", 2, 2);
  const database = await keepReviews(context);
  await page.goto("/vocabulary");
  await expect(page.getByText(`0 / ${String(OWN)} mastered`)).toBeVisible();
  await expect(page.getByText("Ready for the mock")).toHaveCount(0);
  await page.getByRole("link", { name: /Words I know/ }).click();

  // As many tapped as leave exactly the words that are needed.
  let tap = OWN - NEEDED;
  for (let from = 1; from <= OWN; from += 10) {
    const to = Math.min(OWN, from + 9);
    await expect(
      page.getByText(`${String(from)}–${String(to)} of ${String(OWN)}`, {
        exact: true,
      }),
    ).toBeVisible();
    for (let i = 0; i < Math.min(tap, to - from + 1); i++)
      await tiles(page).nth(i).click();
    tap = Math.max(0, tap - (to - from + 1));
    await page
      .getByRole("button", { name: to === OWN ? "Finish" : "Next 10" })
      .click();
  }
  await expect(
    page.getByRole("heading", { name: "All checked" }),
  ).toBeVisible();
  await expect(
    page.getByText(`${String(NEEDED)} / ${String(OWN)} mastered`),
  ).toBeVisible();
  // The end of the check and the card on Today, on a small phone too.
  await page.setViewportSize({ width: 320, height: 568 });
  await textSize(page, 32);
  await fits(page);
  await page.getByRole("button", { name: "Done" }).click();

  await expect(page.getByText("Ready for the mock")).toBeVisible();
  await expect.poll(() => database.rows.size).toBe(NEEDED);
  // It stays until it is closed, also after the app is opened again.
  await page.reload();
  await expect(page.getByText("Ready for the mock")).toBeVisible();
  await fits(page);
  await page.getByRole("button", { name: "Go to the HSK 2 mock" }).click();
  await expect(page).toHaveURL(/\/test\?tab=mock$/);
  // Back inside the app, then opened again: it was kept on the device.
  await page.goBack();
  const mastered = page.getByText(
    `${String(NEEDED)} / ${String(OWN)} mastered`,
  );
  await expect(mastered).toBeVisible();
  await expect(page.getByText("Ready for the mock")).toHaveCount(0);
  await page.reload();
  await expect(mastered).toBeVisible();
  await expect(page.getByText("Ready for the mock")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Words I know/ })).toHaveCount(0);
});

for (const size of [16, 32])
  test(`Words I know at 320 wide, text ${String(size)} px, by keyboard`, async ({
    context,
    page,
  }) => {
    await signedIn(context);
    await keepReviews(context);
    await page.setViewportSize({ width: 320, height: 568 });
    await textSize(page, size);
    await page.goto("/vocabulary");
    await fits(page);
    await page.getByRole("link", { name: /Words I know/ }).focus();
    await page.keyboard.press("Enter");
    const first = tiles(page).first();
    await first.focus();
    await page.keyboard.press("Space");
    await expect(first).toHaveAttribute("aria-pressed", "true");
    await fits(page);
    await page.getByRole("button", { name: "Next 10" }).press("Enter");
    await expect(page.getByText(/^11–20 of/)).toBeVisible();
    await page.getByRole("button", { name: "Undo last 10" }).press("Enter");
    await expect(page.getByText(/^1–10 of/)).toBeVisible();
    await expect(tiles(page).first()).toHaveAttribute("aria-pressed", "true");
    await fits(page);
  });

// A word right on two earlier days: its third is one answer away.
const twice = (item_key: string) => ({
  kind: "word",
  item_key,
  level: 2,
  source: "level",
  saved_at: null,
  saved_at_level: null,
  snapshot: null,
  started_at: "2026-03-01T00:00:00+00:00",
  reps: 2,
  interval_days: 6,
  ease: 2.5,
  lapses: 0,
  last_rating: "good",
  last_reviewed_at: "2026-03-03T12:00:00+00:00",
  due_date: "2026-03-09",
  right_dates: ["2026-03-02", "2026-03-03"],
  missed_date: null,
});

test("dots and marks at 320 wide with doubled text", async ({
  context,
  page,
}) => {
  test.slow();
  await signedIn(context);
  const database = await keepReviews(context);
  for (const { id } of JSON.parse(
    readFileSync("../data/content/words/hsk2.json", "utf8"),
  ) as { id: string }[])
    database.rows.set(`word ${id}`, twice(id));
  await page.setViewportSize({ width: 320, height: 568 });
  await textSize(page, 32);

  await page.goto("/vocabulary?tab=browse");
  const row = page
    .getByRole("listitem")
    .filter({ hasText: "Learning, 2 of 3 days right" })
    .first();
  await expect(row).toBeVisible();
  // Not `fits`: the filters above the list scroll sideways on purpose.
  const spare = await row.evaluate(
    (element) => window.innerWidth - element.getBoundingClientRect().right,
  );
  expect(spare).toBeGreaterThanOrEqual(0);
  expect(await row.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  // The row is the first button; the second plays its clip.
  await row.getByRole("button").first().click();
  await expect(
    page.getByText("2 of 3 days right", { exact: true }),
  ).toBeVisible();
  await fits(page);

  await page.goto("/vocabulary");
  await page.getByRole("link", { name: /Word quiz/ }).click();
  const options = page.getByRole("group", { name: "Answer choices" });
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`${String(i)} / 10`)).toBeVisible();
    await options.getByRole("button").first().click();
    await page.getByRole("button", { name: /^(Next|See results)/ }).click();
  }
  await expect(
    page.getByText("Right on 3 different days = mastered."),
  ).toBeVisible();
  await fits(page);
});

test.describe("on a touch screen", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("Words I know takes two words tapped one after the other", async ({
    context,
    page,
  }) => {
    await signedIn(context);
    await keepReviews(context);
    await page.clock.install();
    await page.goto("/vocabulary/known");
    await expect(tiles(page)).toHaveCount(10);
    // The page's clock stands still: the two taps are at the same moment, on
    // a fast computer as on a slow one.
    await page.clock.pauseAt(Date.now() + 60_000);
    await tiles(page).nth(0).tap();
    await tiles(page).nth(1).tap();
    for (const i of [0, 1])
      await expect(tiles(page).nth(i)).toHaveAttribute("aria-pressed", "true");
  });
});
