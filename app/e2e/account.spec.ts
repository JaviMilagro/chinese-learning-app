// Sign-in in a real browser: docs/account.md.

import { expect, test } from "@playwright/test";
import { fits } from "./fits";
import { settle } from "./settle";
import { scaleText } from "./text";

// A double tap on Resend, on a slow connection, with an outcome already said.
for (const width of [320, 390]) {
  test(`a double tap on Resend stays on the inbox, ${String(width)} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.clock.install();
    let asked = 0;
    let answer: () => void = () => undefined;
    await page.route("https://supabase.test/**", async (route) => {
      asked += 1;
      if (asked === 1) return route.fulfill({ json: {} });
      if (asked === 3)
        await new Promise<void>((done) => {
          answer = done;
        });
      return route.fulfill({
        status: 429,
        json: { code: "over_email_send_rate_limit", msg: "no" },
      });
    });
    await page.goto("/sign-in");
    await page.getByLabel("Email address").fill("learner@example.com");
    await page.getByRole("button", { name: "Email me a sign-in link" }).click();
    await expect(
      page.getByRole("heading", { name: "Check your inbox" }),
    ).toBeFocused();
    await page.clock.fastForward(61_000);
    const resend = page.getByRole("button", { name: "Resend link" });
    await resend.click();
    await expect(page.getByRole("alert")).toContainText("Too many links");
    const before = await resend.boundingBox();
    const x = (before?.x ?? 0) + (before?.width ?? 0) / 2;
    const y = (before?.y ?? 0) + (before?.height ?? 0) / 2;
    await page.mouse.click(x, y);
    await page.mouse.click(x, y);
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(await resend.boundingBox()).toEqual(before);
    await expect(
      page.getByRole("heading", { name: "Check your inbox" }),
    ).toBeVisible();
    expect(asked).toBe(3);
    answer();
  });
}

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
    // fits() cannot see a word broken letter by letter: each link takes one or
    // two lines of its text.
    for (const name of [/^Resend/, "Use another method"]) {
      const link = page.getByRole("button", { name });
      const size = await link.evaluate((element) =>
        parseFloat(getComputedStyle(element).fontSize),
      );
      expect((await link.boundingBox())?.height).toBeLessThan(size * 3.5);
    }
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
    // Larger text squeezes neither Google's mark nor the character's badge.
    const mark = await page
      .getByRole("button", { name: "Continue with Google" })
      .locator("svg")
      .boundingBox();
    expect(mark?.width).toBe(mark?.height);
    const badge = await page
      .locator('header [lang="zh-CN"]')
      .first()
      .boundingBox();
    expect(badge?.height).toBeGreaterThan(100);
    await page.getByRole("button", { name: "Privacy details" }).click();
    const sheet = page.getByRole("dialog", { name: "What we store" });
    await expect(sheet).toBeVisible();
    // It scrolls to its button, which closes it.
    await settle(page);
    await sheet.getByRole("button", { name: "Got it" }).click();
    await expect(sheet).toBeHidden();
  });
}
