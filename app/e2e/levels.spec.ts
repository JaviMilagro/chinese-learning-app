// Change level and the preview in a real browser: docs/account.md §3.5, §3.6.

import { expect, test, type Page } from "@playwright/test";
import { signedIn } from "./learner";
import { scaleText } from "./text";

const fits = (page: Page) =>
  page.evaluate(
    () => document.documentElement.scrollWidth <= window.innerWidth,
  );

for (const width of [320, 390]) {
  test(`the levels and the preview fit ${String(width)} px with large text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(page.context(), "Maya");
    await page.goto("/profile/levels");
    const locked = page.getByRole("button", { name: /^HSK 4 / });
    await expect(locked).toBeVisible();
    await scaleText(page, 2);
    expect(await fits(page)).toBe(true);
    await locked.click();
    await page
      .getByRole("dialog", { name: "HSK 4 is coming later" })
      .getByRole("link", { name: "Preview HSK 4" })
      .click();
    await expect(page.getByText("996 of 996 shown")).toBeVisible();
    await scaleText(page, 2);
    expect(await fits(page)).toBe(true);
    await page.getByLabel("Filter HSK 4 words").fill("jingyan");
    await expect(page.getByText("1 of 996 shown")).toBeVisible();
    // Back returns to the levels.
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/profile\/levels/);
  });
}
