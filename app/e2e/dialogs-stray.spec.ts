// What only a browser can say about a dialog and a stray or hurried learner.

import { expect, test, type Locator, type Page } from "@playwright/test";

const inView = async (locator: Locator) => {
  await expect(locator).toBeInViewport({ ratio: 1 });
};
// The page's clock stands still, and moves only when a test says.
const open = async (page: Page) => {
  await page.clock.install({ time: 0 });
  await page.goto("/showcase.html?leave");
  await page.clock.pauseAt(60_000);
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

      // Where the danger button comes up under the second tap.
      for (const across of [0.6, 0.75, 0.9]) {
        test(`a double tap at ${String(across)} signs nobody out`, async ({
          page,
        }) => {
          await open(page);
          const box = await page
            .getByRole("button", { name: "Leave" })
            .boundingBox();
          const x = (box?.x ?? 0) + (box?.width ?? 0) * across;
          const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;
          const press = () =>
            touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y);
          await press();
          const under = await page.evaluate(
            ([atX = 0, atY = 0]) =>
              document.elementFromPoint(atX, atY)?.textContent,
            [x, y],
          );
          expect(under).toBe("Sign out");
          await page.clock.runFor(150);
          await press();
          await expect(page.getByText("Working…")).toHaveCount(0);
        });
      }

      test("a tap once it has been read signs out", async ({ page }) => {
        await open(page);
        await page.getByRole("button", { name: "Leave" }).click();
        await page.clock.runFor(600);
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
    // A sheet takes no press until it could be read.
    await page.waitForTimeout(600);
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

// The picker is inside a group of its own there.
test("a sheet makes room for the list it holds", async ({ page }) => {
  await page.goto("/showcase.html?short");
  await page.getByRole("button", { name: "Settings" }).click();
  // A sheet takes no press until it could be read.
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: /^HSK level/ }).click();
  // All of it: three levels and the line under them.
  for (const line of await page.getByRole("listitem").all()) await inView(line);
});

// docs/code-standards.md §1, Disclosure: closed until asked. Only a browser
// loads the styles that could show it anyway.
test("a disclosure's panel is not seen until it is opened", async ({
  page,
}) => {
  await page.goto("/showcase.html?dialogs");
  const panel = page.getByText("Listening 72 of 100");
  const toggle = page.getByRole("button", { name: /^View breakdown/ });
  await expect(panel).toBeHidden();
  await toggle.click();
  await expect(panel).toBeVisible();
  await toggle.click();
  await expect(panel).toBeHidden();
});

test("the wheel reaches the end of a sheet, under its title", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 560 });
  await page.goto("/showcase.html?dialogs");
  await page.getByRole("button", { name: "Choose a topic" }).click();
  const last = page.getByRole("button", { name: "Topic 12" });
  await expect(last).not.toBeInViewport();
  await page.mouse.move(160, 400);
  await page.mouse.wheel(0, 2000);
  await inView(last);
  await inView(page.getByRole("button", { name: "Close" }));
});

test("a dangerous answer is red", async ({ page }) => {
  await page.goto("/showcase.html?leave");
  await page.getByRole("button", { name: "Leave" }).click();
  // docs/code-standards.md §1, ConfirmDialog; the theme's danger colour.
  await expect(signOut(page)).toHaveCSS("background-color", "rgb(181, 51, 58)");
});

test("a toast that has nothing to say takes no room", async ({ page }) => {
  await page.goto("/showcase.html?dialogs");
  const box = async (name: string | RegExp) =>
    (await page.getByRole("button", { name }).boundingBox()) ?? {
      y: NaN,
      height: NaN,
    };
  const back = await box("Back");
  const first = await box("Choose a topic");
  const second = await box("Delete account");
  // The same space over the first button as between the two.
  expect(first.y - (back.y + back.height)).toBeCloseTo(
    second.y - (first.y + first.height),
    0,
  );
});

test("a sheet and the busy confirm in it outlast Escape", async ({ page }) => {
  await page.goto("/showcase.html?short");
  await page.getByRole("button", { name: "Settings" }).click();
  // A sheet takes no press until it could be read.
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page.getByRole("button", { name: "Yes, reset" }).click();
  const working = page.getByText("Working…");
  await expect(working).toBeFocused();
  for (let i = 0; i < 8; i++) await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Settings" })).toBeVisible();
  await expect(working).toBeFocused();
  // On top, not behind the sheet it is in.
  const onTop = await working.evaluate((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, y + height / 2) === element;
  });
  expect(onTop).toBe(true);
});
