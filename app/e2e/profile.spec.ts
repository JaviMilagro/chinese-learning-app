// The profile in a real browser: docs/account.md §3.4.

import { expect, test } from "@playwright/test";
import { readdirSync } from "node:fs";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { PAPERS } from "./papers";
import { scaleText } from "./text";
import { settle } from "./settle";

// What the server was given, which the learner of learner.ts, whose mock is
// HSK 3's, may or may not have a paper in.
const hsk3Paper = readdirSync(PAPERS).some((name) => name.startsWith("hsk3-"));

// docs/account.md §3.4: the card speaks of a mock where the app has its paper.
// The made-up papers have one of HSK 2, so this fails if the app stops reading
// them.
test("a level with a paper has its mock line", async ({ page }) => {
  await signedIn(page.context(), "Ana");
  await page.context().route("https://supabase.test/**/profiles*", (route) =>
    route.fulfill({
      json: [
        {
          user_id: "00000000-0000-4000-8000-000000000001",
          display_name: "Ana",
          hsk_level: 2,
          highest_unlocked_level: 2,
          onboarded: true,
        },
      ],
    }),
  );
  await page.goto("/profile");
  await expect(page.getByText("No HSK 2 mock taken yet")).toBeVisible();
  await expect(page.getByText("Pass ≥ 180")).toBeVisible();
});

for (const width of [320, 390]) {
  test(`the profile fits ${String(width)} px, with a long name and large text`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(page.context(), "Ana".padEnd(40, "a"));
    await page.goto("/profile");
    await page.getByRole("button", { name: "View breakdown" }).click();
    await expect(page.getByText("0 / 497")).toBeVisible();
    // The bar is there once the app ships a paper of the level, and not before.
    await expect(page.getByText("No HSK 3 mock taken yet")).toHaveCount(
      hsk3Paper ? 1 : 0,
    );
    await scaleText(page, 2);
    await fits(page);
    await page.getByRole("button", { name: "Sign out" }).click();
    const sheet = page.getByRole("dialog", {
      name: "Sign out on this device?",
    });
    // A sheet takes no press until it could be read.
    await settle(page);
    await sheet.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/sign-in/);
  });
}

// The sheet comes up under the finger that tapped the row.
test.describe("a small touch screen", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

  test("a double tap on the Sign out row signs nobody out", async ({
    page,
  }) => {
    await page.clock.install();
    await signedIn(page.context(), "Ana");
    await page.goto("/profile");
    await page.getByRole("button", { name: "View breakdown" }).click();
    await expect(page.getByText("0 / 497")).toBeVisible();
    // From here the page's clock moves only when told.
    await page.clock.pauseAt(Date.now() + 60_000);

    const row = page.getByRole("button", { name: "Sign out" });
    // At the foot of the screen, where the sheet's answers come up.
    await row.evaluate((element) => {
      element.scrollIntoView({ block: "end" });
    });
    const box = await row.boundingBox();
    const x = (box?.x ?? 0) + (box?.width ?? 0) * 0.75;
    const y = (box?.y ?? 0) + 6;
    await page.touchscreen.tap(x, y);
    const under = await page.evaluate(
      ([atX = 0, atY = 0]) =>
        document.elementFromPoint(atX, atY)?.closest("button")?.textContent,
      [x, y],
    );
    expect(under).toBe("Sign out");
    await page.clock.runFor(120);
    // Not counted as the second of a double tap, which something else would
    // swallow: only the sheet's own wait holds this one back.
    await page.mouse.click(x, y);

    // Read by now: the sheet is still there to be answered.
    await page.clock.runFor(1000);
    await page.getByRole("button", { name: "Stay signed in" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/profile/);
  });
});

test("the privacy sheet opens with its button in view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signedIn(page.context(), "Ana");
  await page.goto("/profile");
  await page.getByRole("button", { name: "Privacy & stored data" }).click();
  const sheet = page.getByRole("dialog", { name: "Privacy & stored data" });
  await expect(sheet.getByRole("button", { name: "Done" })).toBeInViewport({
    ratio: 1,
  });
});

test("on a low screen with large text the privacy text is not covered", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await signedIn(page.context(), "Ana");
  await page.goto("/profile");
  await page.getByRole("button", { name: "Privacy & stored data" }).click();
  const sheet = page.getByRole("dialog", { name: "Privacy & stored data" });
  await scaleText(page, 2);
  // Text enlarged in place is not measured again until the window changes.
  await page.setViewportSize({ width: 320, height: 255 });
  // Where the button would stay, at the foot of what scrolls, there is text.
  const under = await sheet.locator("[data-scroller]").evaluate((body) => {
    body.scrollTop = body.scrollHeight / 3;
    const box = body.getBoundingClientRect();
    const low = Math.min(box.bottom, innerHeight) - 8;
    return document
      .elementFromPoint(box.x + box.width / 2, low)
      ?.closest("button")
      ? "the button"
      : "text";
  });
  expect(under).toBe("text");
});
