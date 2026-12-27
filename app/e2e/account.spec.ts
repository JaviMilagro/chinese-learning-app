// Sign-in and onboarding in a real browser: docs/account.md.

import { boxes } from "./boxes";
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
      // The stored row comes back, as from the database.
      json: [row],
    });
  });
}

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
    const [before] = await boxes(resend);
    const x = (before?.x ?? 0) + (before?.width ?? 0) / 2;
    const y = (before?.y ?? 0) + (before?.height ?? 0) / 2;
    await page.mouse.click(x, y);
    await page.mouse.click(x, y);
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect(await boxes(resend)).toEqual([before]);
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
    // A step takes no press until it could be read.
    await settle(page);
    // A radio is picked by its tile.
    await page.getByText("HSK 3", { exact: true }).click();
    await expect(page.getByRole("radio", { name: "HSK 3" })).toBeChecked();
    // Back and forward between the two steps keeps the name.
    await page.goBack();
    await expect(page.getByLabel("Display name")).toHaveValue(/^Ana/);
    await page.goForward();
    await expect(page.getByRole("radio", { name: "HSK 3" })).toBeChecked();
    // A reload keeps it too.
    await page.reload();
    await expect(page.getByRole("radio", { name: "HSK 3" })).toBeChecked();
    await settle(page);
    // The tiles stay in one row.
    const tops = await page
      .getByRole("radio")
      .evaluateAll((all) =>
        all.map((radio) => radio.parentElement?.getBoundingClientRect().top),
      );
    expect(new Set(tops).size).toBe(1);
    await scaleText(page, 2);
    await fits(page);
    await page.getByRole("button", { name: /Start learning at/ }).click();
    await expect(page.getByRole("link", { name: "Profile" })).toBeVisible();
  });
}

test("a double tap on Continue does not finish onboarding", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await newLearner(page);
  let finishes = 0;
  page.on("request", (request) => {
    if (request.url().includes("/rpc/complete_onboarding")) finishes += 1;
  });
  await page.goto("/onboarding");
  await page.getByLabel("Display name").fill("Ana");
  // From here the page's clock moves only when told.
  await page.clock.pauseAt(Date.now() + 60_000);
  const on = page.getByRole("button", { name: "Continue" });
  const box = await on.boundingBox();
  const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
  const y = (box?.y ?? 0) + 6;
  await page.mouse.click(x, y);
  const start = page.getByRole("button", { name: /Start learning at/ });
  await expect(start).toBeVisible();
  // The next step's button has come up in the same place.
  const under = await page.evaluate(
    ([atX = 0, atY = 0]) =>
      document.elementFromPoint(atX, atY)?.closest("button")?.textContent,
    [x, y],
  );
  expect(under).toBe("Start learning at HSK 1");
  await page.mouse.click(x, y);
  // Real time, for a request that would have been sent.
  await page.waitForTimeout(500);
  expect(finishes).toBe(0);
  await expect(page).toHaveURL(/step=level/);
});
