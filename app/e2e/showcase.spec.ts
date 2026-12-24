// The shared components in a real browser, on /showcase.html. Contrast is
// measured on the theme's colours, in lib/theme.test.ts.

import { expect, test, type Page } from "@playwright/test";

// Each page, with a heading or button only it has and its number of Tab stops.
const PAGES = [
  { query: "", role: "button", name: "Start review", stops: 8 },
  { query: "?writing", role: "heading", name: "Trace", stops: 3 },
  { query: "?long", role: "heading", name: /^Pneumono/, stops: 10 },
] as const;
const CONTROLS = "a[href], button, input, select, textarea, [role=tab]";

async function open(page: Page, { query, role, name }: (typeof PAGES)[number]) {
  await page.goto(`/showcase.html${query}`);
  await page.getByRole(role, { name }).first().waitFor();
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

for (const shown of PAGES) {
  test.describe(`showcase${shown.query}`, () => {
    // docs/code-standards.md §4 rule 12; docs/agent-brief.md.
    test("every control has a name and is at least 44 px", async ({ page }) => {
      await open(page, shown);
      for (const control of await page.locator(CONTROLS).all()) {
        await expect(control).toHaveAccessibleName(/\S/);
        const box = await control.boundingBox();
        expect
          .soft(Math.min(box?.width ?? 0, box?.height ?? 0))
          .toBeGreaterThanOrEqual(44);
      }
    });

    // docs/code-standards.md §4 rule 12: every control has a visible focus
    // ring, the theme's.
    test("the keyboard reaches every control and shows where it is", async ({
      page,
    }) => {
      await open(page, shown);
      let stops = 0;
      for (;;) {
        await page.keyboard.press("Tab");
        const focused = await page.evaluate(() => {
          const element = document.activeElement as HTMLElement | null;
          // Marked on the element itself: two can look exactly alike.
          if (!element || element === document.body || element.dataset.reached)
            return null;
          element.dataset.reached = "yes";
          // Beside it, where the section's own colours apply.
          const probe = document.createElement("div");
          element.parentElement?.append(probe);
          probe.style.outline = "var(--focus-ring)";
          const ring = (of: Element) => {
            const { outlineStyle, outlineWidth, outlineColor } =
              getComputedStyle(of);
            return [outlineStyle, outlineWidth, outlineColor].join(" ");
          };
          const wanted = ring(probe);
          probe.remove();
          // A search field draws the ring round its whole box.
          const rings = [element, element.parentElement].filter(
            (e) => e && ring(e) === wanted,
          );
          return { html: element.outerHTML, rings: rings.length };
        });
        if (!focused) break;
        stops += 1;
        expect.soft(focused.rings, focused.html).toBe(1);
      }
      expect(stops).toBe(shown.stops);
    });

    // docs/code-standards.md §4 rule 12: decorative movement stops.
    test("nothing moves when the learner asks for less motion", async ({
      page,
    }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await open(page, shown);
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

    // docs/code-standards.md §4 rule 12; the screens are phone screens.
    test("there is no sideways scroll at 390 px", async ({ page }) => {
      await open(page, shown);
      const width = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(width).toBeLessThanOrEqual(390);
    });

    // docs/architecture.md: the app serves its fonts itself.
    test("no request leaves the app's address", async ({ page, baseURL }) => {
      const elsewhere: string[] = [];
      page.on("request", (request) => {
        const url = request.url();
        if (!url.startsWith("data:") && !url.startsWith(`${String(baseURL)}/`))
          elsewhere.push(url);
      });
      await open(page, shown);
      await page.waitForLoadState("networkidle");
      expect(elsewhere).toEqual([]);
    });

    // docs/agent-brief.md: text stays readable when it is large.
    for (const larger of [false, true]) {
      test(`all text stays readable at 320 px${larger ? ", doubled" : ""}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: 320, height: 720 });
        await open(page, shown);
        if (larger) await doubleText(page);
        expect(await spilling(page)).toEqual([]);
        expect(await overlapping(page)).toEqual([]);
      });
    }
  });
}

// docs/code-standards.md §4 rule 12: colour, which forced colours take away, is
// never the only sign.
test("forced colours keep the selected tab and the progress bar", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await open(page, PAGES[2]);
  const fill = (selected: boolean) =>
    page
      .locator(`[role=tab][aria-selected="${String(selected)}"]`)
      .first()
      .evaluate((tab) => getComputedStyle(tab).backgroundColor);
  const highlight = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("div"));
    probe.style.forcedColorAdjust = "none";
    probe.style.background = "Highlight";
    return getComputedStyle(probe).backgroundColor;
  });
  expect(await fill(true)).toBe(highlight);
  expect(await fill(false)).not.toBe(highlight);
  const track = await page.getByRole("progressbar").evaluate((bar) => {
    const style = getComputedStyle(bar);
    return [
      style.borderTopStyle,
      style.borderTopColor === style.backgroundColor,
    ];
  });
  expect(track).toEqual(["solid", false]);
});
