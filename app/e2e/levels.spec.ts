// Change level and the preview in a real browser: docs/account.md §3.5, §3.6.

import { expect, test, type Locator } from "@playwright/test";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { settle } from "./settle";
import { scaleText } from "./text";

for (const width of [320, 390]) {
  test(`the levels and the preview fit ${String(width)} px with large text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(page.context(), "Maya");
    await page.goto("/profile/levels");
    const locked = page.getByRole("button", { name: /^HSK 4 / });
    await expect(locked).toBeVisible();
    await page.getByRole("button", { name: /^HSK 1 / }).click();
    await settle(page);
    await scaleText(page, 2);
    await fits(page);
    // fits() cannot see a word broken letter by letter: each answer takes one
    // or two lines of its text.
    for (const name of [/^Keep/, /^Switch to/]) {
      const answer = page.getByRole("button", { name });
      const size = await answer.evaluate((element) =>
        parseFloat(getComputedStyle(element).fontSize),
      );
      expect((await answer.boundingBox())?.height).toBeLessThan(size * 3.5);
    }
    await page.getByRole("button", { name: "Close" }).click();
    await locked.click();
    // A sheet takes no press until it could be read.
    await settle(page);
    await page
      .getByRole("dialog", { name: "HSK 4 is coming later" })
      .getByRole("link", { name: "Preview HSK 4" })
      .click();
    await expect(page.getByRole("list", { name: "HSK 4 words" })).toBeVisible();
    await expect(page.getByText(/ of 996 shown/)).toHaveCount(0);
    // The empty count takes no room: the list follows as the box does.
    const box = async (at: Locator) => (await at.boundingBox()) ?? undefined;
    const said = await box(page.getByText("saved words stay open"));
    const field = await box(page.getByLabel("Filter HSK 4 words"));
    const list = await box(page.getByRole("list", { name: "HSK 4 words" }));
    if (!said || !field || !list) throw new Error("not on the screen");
    expect(list.y - field.y - field.height).toBeLessThanOrEqual(
      field.y - said.y - said.height,
    );
    await scaleText(page, 2);
    await fits(page);
    await page.getByLabel("Filter HSK 4 words").fill("jingyan");
    await expect(page.getByText("1 of 996 shown")).toBeVisible();
    // Back returns to the levels.
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/profile\/levels/);
  });
}

// The sheet closes under the first tap: the second must not press the row that
// was beneath it.
test("a double tap that closes a sheet opens no other", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await signedIn(page.context(), "Maya");
  await page.goto("/profile/levels");
  await expect(page.getByRole("button", { name: /^HSK 4 / })).toBeVisible();
  // Where the rows stand: under a sheet they cannot be asked.
  const rows = await page.locator("li button").evaluateAll((all) =>
    all.map((row) => {
      const { top, bottom } = row.getBoundingClientRect();
      return { top, bottom };
    }),
  );
  await page.getByRole("button", { name: /^HSK 1 / }).click();
  await settle(page);
  const box = await page.getByRole("button", { name: /^Keep/ }).boundingBox();
  const inBox = rows
    .map(({ top, bottom }) => [
      Math.max(top, box?.y ?? 0),
      Math.min(bottom, (box?.y ?? 0) + (box?.height ?? 0)),
    ])
    .find(([top = 0, bottom = 0]) => bottom - top > 8);
  // A row of the list stands under the finger.
  expect(inBox).toBeDefined();
  const at = [
    (box?.x ?? 0) + 20,
    ((inBox?.[0] ?? 0) + (inBox?.[1] ?? 0)) / 2,
  ] as const;
  await page.mouse.dblclick(...at);
  await settle(page);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
