// The shared components in a real browser, on /showcase.html. The theme's
// pairs of colours are measured in lib/theme.test.ts; here, every text on what
// really lies behind it.

import { expect, test, type Locator, type Page } from "@playwright/test";
import { doubleText } from "./text";

// Each page, with a heading or button only it has and its number of Tab stops.
const PAGES = [
  { query: "", role: "button", name: "Start review", stops: 11 },
  { query: "?writing", role: "heading", name: "Trace", stops: 3 },
  { query: "?long", role: "heading", name: /^Pneumono/, stops: 10 },
  { query: "?parts", role: "button", name: /^Listen: 学习/, stops: 14 },
  { query: "?parts-long", role: "button", name: /不好意思/, stops: 14 },
  { query: "?dialogs", role: "button", name: "Choose a topic", stops: 5 },
  { query: "?fill", role: "button", name: "Start", stops: 4 },
  { query: "?looks=vocabulary", role: "button", name: "Save", stops: 32 },
] as const;
const CONTROLS = "a[href], button, input, select, textarea, [role=tab]";

async function open(page: Page, { query, role, name }: (typeof PAGES)[number]) {
  await page.goto(`/showcase.html${query}`);
  await page.getByRole(role, { name }).first().waitFor();
  await page.evaluate(() => document.fonts.ready);
}

// Text that leaves its own box, or a box that leaves the screen.
const spilling = (page: Page) =>
  page.evaluate(() =>
    Array.from(
      document.querySelectorAll<HTMLElement>(
        "button, select, h1, h2, [role=tab] span, span[class]:not([aria-hidden], [role=status])",
      ),
    )
      .filter((element) => {
        const { left, right } = element.getBoundingClientRect();
        // An inline box has no width of its own to spill from.
        const inline = getComputedStyle(element).display === "inline";
        // What is only heard is clipped on purpose.
        if (getComputedStyle(element).clipPath === "inset(50%)") return false;
        // A meaning cut with an ellipsis, in a row that opens (WordRow), is
        // longer than its box on purpose; it still may not leave the screen.
        const cut = getComputedStyle(element).textOverflow === "ellipsis";
        return (
          (!inline && !cut && element.scrollWidth > element.clientWidth + 1) ||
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
      // A screen's header takes the focus on arrival: count from the top.
      await page.evaluate(() => {
        document.body.tabIndex = -1;
        document.body.focus();
        document.body.removeAttribute("tabindex");
      });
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

test("a quiz is answered with the keyboard, and stays marked", async ({
  page,
}) => {
  await open(page, PAGES[3]);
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
  await open(page, PAGES[3]);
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
  await open(page, PAGES[3]);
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
    await open(page, PAGES[3]);
    await page.getByRole("button", { name: /^HSK level/ }).press("Enter");
    if (larger) await doubleText(page);
    const rows = page.getByRole("listitem").getByRole("button");
    await expect(rows).toHaveCount(3);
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
  await open(page, PAGES[3]);
  const opener = page.getByRole("button", { name: /^HSK level/ });
  await opener.press("Space");
  await page.keyboard.press("Escape");
  await expect(opener).toHaveAttribute("aria-expanded", "false");
  await expect(opener).toBeFocused();
  await opener.click();
  await page.getByRole("button", { name: /^HSK 3/ }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "to unlock HSK 3" }),
  ).toBeVisible();
  await expect(opener).toBeFocused();
  await opener.click();
  // A tap on the page itself.
  await page.mouse.click(5, 700);
  await expect(opener).toHaveAttribute("aria-expanded", "false");
});

// docs/code-standards.md §1, Sheet and ConfirmDialog.
const dialog = (page: Page) => page.getByRole("dialog");
const behind = (page: Page) =>
  page.evaluate(
    () =>
      document.activeElement === document.body ||
      Boolean(document.activeElement?.closest("dialog")),
  );

test("a sheet keeps the focus and the scroll, and gives them back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 560 });
  await open(page, PAGES[5]);
  const opener = page.getByRole("button", { name: "Choose a topic" });
  await opener.press("Enter");
  await expect(dialog(page)).toHaveAccessibleName("Pick a topic");
  await expect(page.getByRole("button", { name: "Close" })).toBeFocused();
  // Nothing behind it is reached, also going all the way round.
  for (let i = 0; i < 20; i += 1) {
    await page.keyboard.press("Tab");
    expect(await behind(page)).toBe(true);
  }
  await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
  const inside = await dialog(page).evaluate((element) => {
    const panel = element.firstElementChild as HTMLElement;
    const box = panel.getBoundingClientRect();
    // The head stays, and what is under it scrolls.
    const body = panel.children[1] as HTMLElement;
    return [
      body.scrollHeight > body.clientHeight,
      box.top >= 0,
      box.bottom <= innerHeight,
      panel.scrollWidth <= panel.clientWidth,
    ];
  });
  expect(inside).toEqual([true, true, true, true]);
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(page.locator("html")).not.toHaveCSS("overflow", "hidden");
});

test("Escape in a list inside a sheet leaves the sheet", async ({ page }) => {
  await open(page, PAGES[5]);
  await page.getByRole("button", { name: "Choose a topic" }).click();
  await page.getByRole("button", { name: /^HSK level/ }).press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("listitem")).toHaveCount(0);
  await expect(dialog(page)).toBeVisible();
  // A scrim takes no tap until the dialog has been read.
  await page.waitForTimeout(600);
  await page.mouse.click(5, 5);
  await expect(dialog(page)).toHaveCount(0);
});

test("a dangerous confirm ignores a tap beside it", async ({ page }) => {
  await open(page, PAGES[5]);
  await page.getByRole("button", { name: "Delete account" }).click();
  await page.waitForTimeout(600);
  await page.mouse.click(5, 5);
  await expect(dialog(page)).toBeVisible();
  const confirm = page.getByRole("button", { name: "Delete forever" });
  await expect(confirm).toBeDisabled();
  await page.getByRole("textbox").fill("DELETE");
  await expect(confirm).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
});

// Every control of an open dialog is a target, and its text stays on screen.
for (const name of ["Choose a topic", "Delete account"]) {
  test(`${name}: readable at 320 px with doubled text`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await open(page, PAGES[5]);
    await page.getByRole("button", { name }).click();
    for (const control of await dialog(page).locator(CONTROLS).all()) {
      await expect(control).toHaveAccessibleName(/\S/);
    }
    for (const control of await dialog(page).getByRole("button").all()) {
      const box = await control.boundingBox();
      expect
        .soft(Math.min(box?.width ?? 0, box?.height ?? 0))
        .toBeGreaterThanOrEqual(44);
    }
    await doubleText(page);
    const sideways = await dialog(page).evaluate(
      (element) =>
        (element.firstElementChild?.scrollWidth ?? 0) -
        (element.firstElementChild?.clientWidth ?? 0),
    );
    expect(sideways).toBeLessThanOrEqual(0);
  });
}

test("a toast and an opened section are readable and reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await open(page, PAGES[5]);
  await page.getByRole("button", { name: "Add to review" }).click();
  await page.getByRole("button", { name: /^View breakdown/ }).press("Enter");
  await expect(page.getByText("Reading 64 of 100")).toBeVisible();
  await doubleText(page);
  expect(await spilling(page)).toEqual([]);
  expect(await overlapping(page)).toEqual([]);
  await page.getByRole("button", { name: "Dismiss notice" }).press("Enter");
  await expect(page.getByRole("status")).toBeEmpty();
});

// From near the bottom of a small screen the list opens where its rows fit.
for (const down of [0, 420]) {
  test(`every level is reached from ${String(down)} px down`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await open(page, PAGES[3]);
    const opener = page.getByRole("button", { name: /^HSK level/ });
    await opener.evaluate((button, margin) => {
      button.style.marginTop = `${String(margin)}px`;
    }, down);
    await opener.press("Enter");
    const list = await page.getByRole("list").boundingBox();
    expect(list?.y).toBeGreaterThanOrEqual(0);
    expect((list?.y ?? 0) + (list?.height ?? 0)).toBeLessThanOrEqual(568);
    for (const row of await page.getByRole("listitem").all()) {
      await row.scrollIntoViewIfNeeded();
      await expect(row).toBeInViewport({ ratio: 0.9 });
    }
  });
}

test("every level is reached from inside a sheet", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page, PAGES[5]);
  await page.getByRole("button", { name: "Choose a topic" }).click();
  await page.getByRole("button", { name: /^HSK level/ }).press("Enter");
  for (const row of await page.getByRole("listitem").all()) {
    await row.scrollIntoViewIfNeeded();
    await expect(row).toBeInViewport({ ratio: 0.9 });
  }
});

test("a tap on the Coming later line changes nothing, in a sheet", async ({
  page,
}) => {
  await open(page, PAGES[5]);
  await page.getByRole("button", { name: "Choose a topic" }).click();
  const opener = page.getByRole("button", { name: /^HSK level/ });
  await opener.press("Enter");
  // A sheet takes no press until it could be read.
  await page.waitForTimeout(600);
  await page.getByText("Coming later").click();
  await expect(page.getByRole("list")).toBeVisible();
  expect(
    await page
      .getByRole("list")
      .evaluate((list) => list.parentElement?.contains(document.activeElement)),
  ).toBe(true);
  // Escape is still the list's, so the sheet stays.
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await expect(dialog(page)).toBeVisible();
});

// The shared pill and each button's own rules come from two stylesheets.
test("a list row's audio button has no outline, the compact slow one has", async ({
  page,
}) => {
  await page.goto("/showcase.html?parts");
  const clear = "rgba(0, 0, 0, 0)";
  const row = page.getByRole("button", { name: "Play 学习" });
  await expect(row).toHaveCSS("border-top-color", clear);
  const slow = page.getByRole("button", { name: "Play at 0.75× 学习" });
  await expect(slow).not.toHaveCSS("border-top-color", clear);
});

// As the Vocabulary prototype has them.
test("a word row's tag is centred with its audio button", async ({ page }) => {
  await page.goto("/showcase.html?parts");
  const middle = async (locator: Locator) => {
    const box = await locator.boundingBox();
    return box ? box.y + box.height / 2 : NaN;
  };
  const tag = await middle(page.getByText("Mistake", { exact: true }));
  const audio = await middle(page.getByRole("button", { name: "Play 学习" }));
  expect(Math.abs(tag - audio)).toBeLessThan(1);
});

// docs/vocabulary.md 9.5.
test("a clip that cannot play without a connection says so", async ({
  page,
  context,
}) => {
  await open(page, PAGES[3]);
  const button = page.locator("button", { hasText: "Slow" }).first();
  await expect(button).toBeVisible();
  await context.setOffline(true);
  await button.click();
  await expect(page.getByText("Audio unavailable offline")).toBeInViewport();
});

test("the search field draws one ring, round all of it", async ({ page }) => {
  await open(page, PAGES[0]);
  const input = page.getByRole("searchbox").first();
  await input.focus();
  await page.keyboard.press("a");
  await expect(input).toHaveCSS("outline-style", "none");
  await expect(input.locator("..")).toHaveCSS("outline-style", "solid");
});
