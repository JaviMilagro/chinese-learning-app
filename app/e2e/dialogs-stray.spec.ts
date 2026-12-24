// What only a browser can say about a dialog and a stray or hurried learner.

import { expect, test, type Locator, type Page } from "@playwright/test";

const inView = async (locator: Locator) => {
  await expect(locator).toBeInViewport({ ratio: 1 });
};
const signOut = (page: Page) =>
  page.getByRole("button", { name: "Sign out", exact: true });

for (const width of [320, 390]) {
  for (const touch of [false, true]) {
    test.describe(`${String(width)} px, ${touch ? "touch" : "mouse"}`, () => {
      test.use({
        viewport: { width, height: width === 320 ? 568 : 844 },
        hasTouch: touch,
      });

      // Across the opener, wherever the answers come up under it.
      for (const across of [0.2, 0.5, 0.8]) {
        test(`a double tap at ${String(across)} signs nobody out`, async ({
          page,
        }) => {
          await page.goto("/showcase.html?leave");
          const box = await page
            .getByRole("button", { name: "Leave" })
            .boundingBox();
          const x = (box?.x ?? 0) + (box?.width ?? 0) * across;
          const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
          const press = () =>
            touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
          await press();
          await page.waitForTimeout(150);
          await press();
          await expect(page.getByText("Working…")).toHaveCount(0);
        });
      }

      test("a tap once it has been read signs out", async ({ page }) => {
        await page.goto("/showcase.html?leave");
        await page.getByRole("button", { name: "Leave" }).click();
        await page.waitForTimeout(600);
        if (touch) await signOut(page).tap();
        else await signOut(page).click();
        await expect(page.getByText("Working…")).toBeVisible();
      });
    });
  }
}

test("nothing leaves a dialog while it works", async ({ page }) => {
  await page.goto("/showcase.html?leave");
  await page.getByRole("button", { name: "Leave" }).press("Enter");
  await page.waitForTimeout(600);
  await signOut(page).press("Enter");
  const dialog = page.getByRole("dialog", { name: "Sign out?" });
  await expect(page.getByText("Working…")).toBeFocused();
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
  }
  await expect(signOut(page)).toBeDisabled();
  await expect(page.getByRole("button", { name: "Cancel" })).toBeDisabled();
});

test("a press that ends inside the sheet does not close it", async ({
  page,
}) => {
  await page.goto("/showcase.html?dialogs");
  await page.getByRole("button", { name: "Choose a topic" }).click();
  await page.waitForTimeout(600);
  await page.mouse.move(10, 10);
  await page.mouse.down();
  await page.mouse.move(195, 600);
  await page.mouse.up();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("a long confirm keeps its title and answers in view", async ({ page }) => {
  await page.setViewportSize({ width: 568, height: 320 });
  await page.goto("/showcase.html?dialogs");
  await page.getByRole("button", { name: "Delete account" }).click();
  await inView(page.getByRole("heading", { name: "Delete your account?" }));
  await inView(page.getByRole("button", { name: "Cancel" }));
});

for (const [width, height] of [
  [390, 844],
  [1280, 800],
  [320, 480],
] as const) {
  test(`in a sheet the level list stays by its button, ${String(width)} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/showcase.html?dialogs");
    await page.getByRole("button", { name: "Choose a topic" }).click();
    const opener = page.getByRole("button", { name: /^HSK level/ });
    await opener.click();
    const list = page.getByRole("list");
    const gap = async () => {
      const button = await opener.boundingBox();
      const box = await list.boundingBox();
      // Below it, edge to edge on the left.
      expect(Math.abs((box?.x ?? 0) - (button?.x ?? 0))).toBeLessThan(2);
      return (box?.y ?? 0) - (button?.y ?? 0) - (button?.height ?? 0);
    };
    expect(Math.abs((await gap()) - 6)).toBeLessThan(2);
    await list.evaluate((element) => {
      element.parentElement?.parentElement?.scrollBy(0, 100);
    });
    expect(Math.abs((await gap()) - 6)).toBeLessThan(2);
    await inView(page.getByRole("button", { name: "Close" }));
    await inView(page.getByRole("heading", { name: "Pick a topic" }));
  });
}

test("a sheet makes room for the list it holds", async ({ page }) => {
  await page.goto("/showcase.html?short");
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByRole("button", { name: /^HSK level/ }).click();
  const box = await page.getByRole("list").boundingBox();
  expect(box?.height).toBeGreaterThan(200);
});
