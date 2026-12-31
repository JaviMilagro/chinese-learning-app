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
  await page.getByRole("button", { name: "Done" }).click();

  await expect(page.getByText("Ready for the mock")).toBeVisible();
  await expect.poll(() => database.rows.size).toBe(NEEDED);
  // It stays until it is closed, also after the app is opened again.
  await page.reload();
  await expect(page.getByText("Ready for the mock")).toBeVisible();
  await page.getByRole("button", { name: "Go to the HSK 2 mock" }).click();
  await expect(page).toHaveURL(/\/test\?tab=mock$/);
  await page.goto("/vocabulary");
  await expect(
    page.getByText(`${String(NEEDED)} / ${String(OWN)} mastered`),
  ).toBeVisible();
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
