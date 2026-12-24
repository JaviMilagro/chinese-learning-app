// The shared components in a real browser, on /showcase.html. The rules are
// docs/agent-brief.md (tap targets, names, contrast) and docs/code-standards.md
// §4 rule 12.

import { expect, test, type Page } from "@playwright/test";

const PAGES = ["", "?writing", "?long", "?parts", "?parts-long"];
const CONTROLS = "a[href], button, input, select, textarea, [role=tab]";

async function open(page: Page, query: string) {
  await page.goto(`/showcase.html${query}`);
  await page.getByRole("button").first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

// The browser's own "larger text": every size twice what it is.
const doubleText = (page: Page) =>
  page.evaluate(() => {
    const sizes = Array.from(
      document.querySelectorAll<HTMLElement>("body *"),
      (element) =>
        [element, parseFloat(getComputedStyle(element).fontSize)] as const,
    );
    for (const [element, size] of sizes)
      element.style.fontSize = `${String(size * 2)}px`;
  });

// Text that leaves its own box, or a box that leaves the screen.
const spilling = (page: Page) =>
  page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLElement>(
        "button, select, h1, h2, [role=tab] span, span[class]:not([aria-hidden])",
      ),
    )
      .filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        // An inline box has no width of its own to spill from.
        const inline = getComputedStyle(element).display === "inline";
        return (
          (!inline && element.scrollWidth > element.clientWidth + 1) ||
          left < 0 ||
          right > document.documentElement.clientWidth
        );
      })
      .map((element) => element.textContent),
  );

// Controls and titles that lie over one another.
const overlapping = (page: Page) =>
  page.evaluate(() => {
    const all = Array.from(document.querySelectorAll("button, select, h1, h2"));
    return all.flatMap((a, i) =>
      all.slice(i + 1).flatMap((b) => {
        const one = a.getBoundingClientRect();
        const two = b.getBoundingClientRect();
        const covered =
          one.left < two.right - 1 &&
          two.left < one.right - 1 &&
          one.top < two.bottom - 1 &&
          two.top < one.bottom - 1;
        return covered ? [`${a.textContent} / ${b.textContent}`] : [];
      }),
    );
  });

for (const query of PAGES) {
  test.describe(`showcase${query}`, () => {
    test("every control has a name and is at least 44 px", async ({ page }) => {
      await open(page, query);
      for (const control of await page.locator(CONTROLS).all()) {
        await expect(control).toHaveAccessibleName(/\S/);
        const box = await control.boundingBox();
        expect
          .soft(Math.min(box?.width ?? 0, box?.height ?? 0))
          .toBeGreaterThanOrEqual(44);
      }
    });

    test("the keyboard reaches controls that show where it is", async ({
      page,
    }) => {
      await open(page, query);
      const seen = new Set<string>();
      for (;;) {
        await page.keyboard.press("Tab");
        const focused = await page.evaluate(() => {
          const element = document.activeElement;
          if (!element || element === document.body) return null;
          // A search field draws the ring round its whole box.
          const rings = [element, element.parentElement].filter(
            (e) => e && getComputedStyle(e).outlineStyle !== "none",
          );
          return {
            key: element.outerHTML,
            rings: rings.length,
          };
        });
        if (!focused || seen.has(focused.key)) break;
        seen.add(focused.key);
        expect.soft(focused.rings, focused.key).toBe(1);
      }
      expect(seen.size).toBeGreaterThan(2);
    });

    test("nothing moves when the learner asks for less motion", async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, query);
      const moving = await page.evaluate(() => {
        // A component that moves, as a later one will.
        const probe = document.body.appendChild(document.createElement("div"));
        probe.style.transition = "opacity 1s";
        probe.style.animation = "spin 1s infinite";
        return Array.from(document.querySelectorAll("*")).filter((element) => {
          const style = getComputedStyle(element);
          return (
            style.animationName !== "none" || style.transitionDuration !== "0s"
          );
        }).length;
      });
      expect(moving).toBe(0);
    });

    test("there is no sideways scroll at 390 px", async ({ page }) => {
      await open(page, query);
      const width = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(width).toBeLessThanOrEqual(390);
    });

    test("no request leaves the app's address", async ({ page, baseURL }) => {
      const elsewhere: string[] = [];
      page.on("request", (request) => {
        const url = request.url();
        if (!url.startsWith("data:") && !url.startsWith(`${String(baseURL)}/`))
          elsewhere.push(url);
      });
      await open(page, query);
      await page.waitForLoadState("networkidle");
      expect(elsewhere).toEqual([]);
    });

    for (const larger of [false, true]) {
      test(`all text stays readable at 320 px${larger ? ", doubled" : ""}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 320, height: 720 });
        await open(page, query);
        if (larger) await doubleText(page);
        expect(await spilling(page)).toEqual([]);
        expect(await overlapping(page)).toEqual([]);
      });
    }
  });
}

test("forced colours keep the selected tab and the progress bar", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "?long");
  const fill = (selected: boolean) =>
    page
      .locator(`[role=tab][aria-selected="${String(selected)}"]`)
      .first()
      .evaluate((tab) => getComputedStyle(tab).backgroundColor);
  expect(await fill(true)).not.toBe(await fill(false));
  const track = await page.getByRole("progressbar").evaluate((bar) => {
    const style = getComputedStyle(bar);
    return [
      style.borderTopStyle,
      style.borderTopColor === style.backgroundColor,
    ];
  });
  expect(track).toEqual(["solid", false]);
});

test("a quiz is answered with the keyboard, and stays marked", async ({
  page,
}) => {
  await open(page, "?parts");
  const wrong = page.getByRole("button", { name: /^B / });
  await wrong.focus();
  // Arrows and shortcuts pick nothing.
  for (const key of ["ArrowDown", "ArrowUp", "Control+b", "Alt+b"])
    await page.keyboard.press(key);
  await expect(wrong).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Enter");
  await expect(wrong).toHaveAccessibleName(/Wrong$/);
  await expect(wrong).toBeFocused();
  await expect(page.getByRole("button", { name: /^A / })).toHaveAccessibleName(
    /Correct$/,
  );
});

test("an audio button plays, or says that it could not", async ({ page }) => {
  await open(page, "?parts");
  const listen = page.getByRole("button", { name: /^Listen:/ });
  await listen.press("Space");
  await expect(
    page.getByRole("button", { name: /^Playing…:/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: /Slow:/ }).press("Enter");
  await expect(
    page.getByRole("button", { name: /could not play/ }),
  ).toBeVisible();
});

test("forced colours keep a picked and a playing button apart", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, "?parts");
  const answer = page.getByRole("button", { name: /^B / });
  const border = () =>
    answer.evaluate((e) => getComputedStyle(e).borderTopWidth);
  const before = await border();
  await answer.click();
  expect(await border()).not.toBe(before);
});

for (const larger of [false, true]) {
  test(`the open level list stays on a 320 px screen${larger ? ", doubled" : ""}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await open(page, "?parts");
    await page.getByRole("button", { name: /^HSK level/ }).press("Enter");
    if (larger) await doubleText(page);
    const rows = page.getByRole("listitem").getByRole("button");
    await expect(rows).toHaveCount(7);
    for (const row of await rows.all()) {
      await expect(row).toHaveAccessibleName(/^HSK/);
      // Rows further down are reached by scrolling the list.
      await row.scrollIntoViewIfNeeded();
      const box = await row.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
      expect(box?.x).toBeGreaterThanOrEqual(0);
      expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);
      await expect(row).toBeInViewport({ ratio: 0.9 });
    }
    expect(await spilling(page)).toEqual([]);
  });
}

test("a locked level is reported, and Escape closes the list", async ({
  page,
}) => {
  await open(page, "?parts");
  const opener = page.getByRole("button", { name: /^HSK level/ });
  await opener.press("Space");
  await page.keyboard.press("Escape");
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await expect(opener).toBeFocused();
  await opener.click();
  await page.getByRole("button", { name: /^HSK 3/ }).click();
  await expect(page.getByRole("status")).toContainText("to unlock HSK 3");
  await expect(opener).toBeFocused();
  await opener.click();
  // A tap on the page itself.
  await page.mouse.click(5, 700);
  await expect(opener).toHaveAttribute("aria-expanded", "false");
});
