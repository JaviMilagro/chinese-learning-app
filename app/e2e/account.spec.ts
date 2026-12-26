// Sign-in in a real browser: docs/account.md.

import { expect, test } from "@playwright/test";
import { fits } from "./fits";
import { settle } from "./settle";
import { scaleText } from "./text";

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
    // It scrolls to its button, which closes it.
    await settle(page);
    await sheet.getByRole("button", { name: "Got it" }).click();
    await expect(sheet).toBeHidden();
  });
}
