// The shared components in a real browser, on /showcase.html. The rules are
// docs/agent-brief.md (tap targets, names, contrast) and docs/code-standards.md
// §4 rule 12.

import { expect, test, type Page } from "@playwright/test";

const PAGES = ["", "?writing", "?long"];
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
      document.querySelectorAll<HTMLElement>("button, h1, h2, [role=tab] span"),
    )
      .filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        return (
          element.scrollWidth > element.clientWidth + 1 ||
          left < 0 ||
          right > document.documentElement.clientWidth
        );
      })
      .map((element) => element.textContent),
  );

// Controls and titles that lie over one another.
const overlapping = (page: Page) =>
  page.evaluate(() => {
    const all = Array.from(document.querySelectorAll("button, h1, h2"));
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
