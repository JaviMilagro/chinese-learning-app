// Deleting the account in a real browser: docs/account.md §3.4 and §8.

import { expect, test } from "@playwright/test";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { asleep, saysWaking } from "./sleeping";
import { settle } from "./settle";
import { scaleText } from "./text";

test("a deleted account leaves nothing on the device, and sign-in says so", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signedIn(page.context(), "Maya");
  const asked: string[] = [];
  await page.route("https://api.test/account", (route) => {
    asked.push(`${route.request().method()} ${route.request().url()}`);
    return route.fulfill({
      status: 204,
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.goto("/profile");
  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await scaleText(page, 2);
  await fits(page);
  // fits() cannot see a word broken letter by letter.
  for (const name of ["Cancel", "Delete forever"]) {
    const answer = dialog.getByRole("button", { name });
    const size = await answer.evaluate((element) =>
      parseFloat(getComputedStyle(element).fontSize),
    );
    expect((await answer.boundingBox())?.height).toBeLessThan(size * 3.5);
  }
  // A tap beside it does nothing.
  await settle(page);
  await page.mouse.click(2, 2);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("textbox").fill("delete");
  await dialog.getByRole("button", { name: "Delete forever" }).click();
  await expect(
    page.getByText("Your account and learning data have been deleted."),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/sign-in$/);
  expect(asked).toEqual(["DELETE https://api.test/account"]);
  // Neither the session nor the learner's database is left.
  // The list of what is still to be removed is empty.
  expect(
    await page.evaluate(() => Object.fromEntries(Object.entries(localStorage))),
  ).toEqual({
    "chinese-learning-app.wipe": "[]",
    // Which sections the server has open: nothing of the learner's.
    "open-sections": "[]",
  });
  expect(
    await page.evaluate(async () =>
      (await indexedDB.databases()).map(({ name }) => name),
    ),
  ).toEqual([]);
});

// A phone on its side with large text: between a fixed title and fixed buttons
// a line or so would be left.
test("on a low screen the whole dialog scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await signedIn(page.context(), "Maya");
  await page.goto("/profile");
  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await scaleText(page, 2);
  // Text enlarged in place is not measured again until the window changes.
  await page.setViewportSize({ width: 667, height: 374 });
  await fits(page);
  expect(
    await dialog
      .locator("[data-scroller]")
      .evaluate((element) => element.scrollHeight - element.clientHeight),
  ).toBeLessThanOrEqual(0);
});

// Back takes the dialog with its screen: only a real browser orders the history
// and its listeners as a learner's does.
test("a failure after Back is told where the learner is", async ({ page }) => {
  await signedIn(page.context(), "Maya");
  let fail: () => Promise<void> = () => Promise.resolve();
  const held = new Promise<void>((asked) => {
    void page.route("https://api.test/account", (route) => {
      fail = () => route.abort();
      asked();
    });
  });
  await page.goto("/");
  await page.getByRole("link", { name: "Profile" }).click();
  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await dialog.getByRole("textbox").fill("DELETE");
  await settle(page);
  await dialog.getByRole("button", { name: "Delete forever" }).click();
  await held;
  await page.goBack();
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await fail();
  await expect(page.getByRole("alert")).toContainText(
    "We could not confirm that your account was deleted.",
  );
  // Low and with large text, the notice scrolls to its button.
  await page.setViewportSize({ width: 320, height: 200 });
  await scaleText(page, 2);
  const dismiss = page.getByRole("button", { name: "Dismiss" });
  // Neither the words nor the button is squeezed to fit.
  expect(
    await page
      .getByRole("alert")
      .locator("> *")
      .evaluateAll((all) =>
        all.map((element) => element.scrollHeight - element.clientHeight),
      ),
  ).toEqual([0, 0]);
  await dismiss.scrollIntoViewIfNeeded();
  await expect(dismiss).toBeInViewport({ ratio: 1 });
  await dismiss.click();
  await expect(page.getByRole("alert")).toHaveCount(0);
});

// The notice comes behind a sheet, which holds the focus until it closes.
for (const [opener, sheet] of [
  ["Sign out", "Sign out on this device?"],
  ["Privacy & stored data", "Privacy & stored data"],
] as const)
  test(`a failure behind the sheet of ${opener} is read once it closes`, async ({
    page,
  }) => {
    await signedIn(page.context(), "Maya");
    let fail: () => Promise<void> = () => Promise.resolve();
    const held = new Promise<void>((asked) => {
      void page.route("https://api.test/account", (route) => {
        fail = () => route.abort();
        asked();
      });
    });
    await page.goto("/");
    await page.getByRole("link", { name: "Profile" }).click();
    await page.getByRole("button", { name: "Delete account" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete your account?" });
    await dialog.getByRole("textbox").fill("DELETE");
    await settle(page);
    await dialog.getByRole("button", { name: "Delete forever" }).click();
    await held;
    await page.goBack();
    await page.getByRole("link", { name: "Profile" }).click();
    await page.getByRole("button", { name: opener }).click();
    await expect(page.getByRole("dialog", { name: sheet })).toBeVisible();
    await fail();
    // There, and out of reach behind the sheet.
    const notice = page.locator("[data-lasting]");
    await expect(notice).toBeAttached();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(notice).toBeFocused();
  });

test("a deletion waits for a server that sleeps, and is sent once", async ({
  page,
  context,
}) => {
  await signedIn(context, "Maya");
  const wake = await asleep(context, []);
  let deletions = 0;
  await page.route("https://api.test/account", (route) => {
    deletions += 1;
    return route.fulfill({
      status: 204,
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.goto("/profile");
  await page.getByRole("button", { name: "Delete account" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await dialog.getByRole("textbox").fill("delete");
  await settle(page);
  await dialog.getByRole("button", { name: "Delete forever" }).click();
  await saysWaking(page, "delete-account");
  expect(deletions).toBe(0);
  wake();
  await expect(
    page.getByText("Your account and learning data have been deleted."),
  ).toBeVisible();
  expect(deletions).toBe(1);
});
