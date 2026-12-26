// The profile in a real browser: docs/account.md §3.4.

import { expect, test } from "@playwright/test";
import { signedIn } from "./learner";
import { scaleText } from "./text";

for (const width of [320, 390]) {
  test(`the profile fits ${String(width)} px, with a long name and large text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(page.context(), "Ana".padEnd(40, "a"));
    await page.goto("/profile");
    await expect(page.getByText("No HSK 3 mock taken yet")).toBeVisible();
    await page.getByRole("button", { name: "View breakdown" }).click();
    await expect(page.getByText("0 / 497")).toBeVisible();
    await scaleText(page, 2);
    const fits = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(fits).toBe(true);
    await page.getByRole("button", { name: "Sign out" }).click();
    const sheet = page.getByRole("dialog", {
      name: "Sign out on this device?",
    });
    await sheet.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/sign-in/);
  });
}
