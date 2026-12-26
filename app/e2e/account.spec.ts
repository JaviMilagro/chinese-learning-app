// Sign-in and onboarding in a real browser: docs/account.md.

import { expect, test, type Page } from "@playwright/test";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { settle } from "./settle";
import { scaleText } from "./text";

// A learner who has signed in and has no profile yet, then makes one.
async function newLearner(page: Page) {
  await signedIn(page.context());
  let row: Record<string, unknown> | null = null;
  await page.route("https://supabase.test/**", async (route) => {
    const request = route.request();
    const url = request.url();
    const body = (request.postDataJSON() ?? {}) as Record<string, unknown>;
    if (url.includes("/rpc/complete_onboarding")) {
      row = {
        ...row,
        hsk_level: body.p_level,
        highest_unlocked_level: body.p_level,
        onboarded: true,
      };
      return route.fulfill({ status: 204 });
    }
    if (!url.includes("/profiles")) return route.fulfill({ json: [] });
    if (request.method() === "GET")
      return route.fulfill({ json: row ? [row] : [] });
    if (request.method() === "PATCH" && !row)
      return route.fulfill({ json: [] });
    row = { hsk_level: null, onboarded: false, ...row, ...body };
    return route.fulfill({
      status: request.method() === "POST" ? 201 : 200,
      json: [{ id: "x" }],
    });
  });
}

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

  test(`onboarding fits ${String(width)} px and leads Home`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await newLearner(page);
    await page.goto("/onboarding");
    await page.getByLabel("Display name").fill("Ana".padEnd(40, "a"));
    await fits(page);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page).toHaveURL(/step=level/);
    await fits(page);
    // A radio is picked by its tile.
    await page.getByText("HSK 3", { exact: true }).click();
    await expect(page.getByRole("radio", { name: "HSK 3" })).toBeChecked();
    // Back and forward between the two steps keeps the name.
    await page.goBack();
    await expect(page.getByLabel("Display name")).toHaveValue(/^Ana/);
    await page.goForward();
    await scaleText(page, 2);
    await fits(page);
    await page.getByRole("button", { name: /Start learning at/ }).click();
    await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
  });
}
