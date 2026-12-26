// Sign-in in a real browser: docs/account.md.

import { expect, test, type Page } from "@playwright/test";
import { scaleText } from "./text";

// The page clips what leaves it, so its own width says nothing: each thing to
// read or press is measured.
const fits = async (page: Page) => {
  const outside = await page
    .locator("h1, p, label, input, button, strong")
    .evaluateAll((all) =>
      all
        .filter((element) => {
          const { left, right } = element.getBoundingClientRect();
          return (
            left < -0.5 ||
            right > window.innerWidth + 0.5 ||
            element.scrollWidth > element.clientWidth + 1
          );
        })
        .map((element) => element.outerHTML.slice(0, 80)),
    );
  expect(outside).toEqual([]);
};

for (const width of [320, 390]) {
  test(`sign-in fits ${String(width)} px, also with text twice the size`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/sign-in");
    await expect(
      page.getByRole("button", { name: "Continue with Google" }),
    ).toBeVisible();
    await fits(page);
    await scaleText(page, 2);
    await fits(page);
    await page.getByRole("button", { name: "Privacy details" }).click();
    const sheet = page.getByRole("dialog", { name: "What we store" });
    await expect(sheet).toBeVisible();
    // It scrolls to its button, which closes it. A sheet takes no press until
    // it could be read.
    await page.waitForTimeout(600);
    await sheet.getByRole("button", { name: "Got it" }).click();
    await expect(sheet).toBeHidden();
  });
}
