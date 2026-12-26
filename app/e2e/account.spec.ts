// Sign-in in a real browser: docs/account.md.

import { expect, test } from "@playwright/test";
import { fits } from "./fits";
import { settle } from "./settle";
import { scaleText } from "./text";

for (const width of [320, 390]) {
  test(`a long address fits ${String(width)} px once the link is sent`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.route("https://supabase.test/**", (route) =>
      route.fulfill({ json: {} }),
    );
    await page.goto("/sign-in");
    const field = page.getByLabel("Email address");
    // 16px, or iPhones zoom the page on focus.
    await expect(field).toHaveCSS("font-size", "16px");
    const details = page.getByRole("button", { name: "Privacy details" });
    expect((await details.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await field.fill(`${"a".repeat(60)}@example.com`);
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(
      page.getByRole("heading", { name: "Check your inbox" }),
    ).toBeVisible();
    await scaleText(page, 2);
    await fits(page);
  });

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
