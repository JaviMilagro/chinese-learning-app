// The Writing launcher in a real browser: what only layout can say.

import { expect, test, type Page } from "@playwright/test";
import { signedIn } from "./learner";
import { strokesOnScreen, write } from "./pen";
import { doubleText, scaleText } from "./text";

// A character rated Again, so the card wears its count.
const MISSED = {
  kind: "character",
  item_key: "比",
  level: 2,
  source: "level",
  saved_at: null,
  saved_at_level: null,
  snapshot: null,
  started_at: "2026-03-01T00:00:00+00:00",
  reps: 1,
  interval_days: 1,
  ease: 2.5,
  lapses: 1,
  last_rating: "again",
  last_reviewed_at: "2026-03-01T00:00:00+00:00",
  due_at: "2026-03-02T00:00:00+00:00",
};

const fits = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
        document.documentElement.clientWidth &&
      Array.from(document.querySelectorAll("button, a, h1, h2, p, span"))
        .filter((e) => !e.closest("[aria-hidden]"))
        .every(
          (e) =>
            e.getBoundingClientRect().right <=
            document.documentElement.clientWidth,
        ),
  );

for (const width of [320, 390]) {
  for (const [text, grow] of [
    ["usual", () => Promise.resolve()],
    ["doubled", doubleText],
  ] as const) {
    test(`launcher at ${String(width)} px, ${text} text: nothing spills`, async ({
      context,
      page,
    }) => {
      await signedIn(context);
      await context.route("https://supabase.test/**/review_items*", (route) =>
        route.fulfill({ json: [MISSED] }),
      );
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/writing");
      const start = page.getByRole("button", { name: "Start writing" });
      await expect(start).toBeVisible();
      await expect(page.getByText("1 to review")).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await grow(page);
      expect(await fits(page)).toBe(true);
      // Words are not squeezed into a column: the badge goes below them, and
      // the arrow stays level with the card's middle.
      const card = page.getByRole("link", { name: /Review mistakes/ });
      const words = await card.getByText("Review mistakes").boundingBox();
      expect(words?.width).toBeGreaterThan(width / 4);
      const [whole, arrow] = await Promise.all([
        card.boundingBox(),
        card.locator(":scope > svg").boundingBox(),
      ]);
      const middle = (box: typeof whole) =>
        (box?.y ?? 0) + (box?.height ?? 0) / 2;
      expect(Math.abs(middle(arrow) - middle(whole))).toBeLessThan(8);
      // A word of the other card's title is not broken in two.
      const lines = await page
        .getByRole("heading", { name: "Quick handwriting" })
        .evaluate((h) => {
          const size = parseFloat(getComputedStyle(h).fontSize);
          return h.getBoundingClientRect().height / size;
        });
      // Two lines at most.
      expect(lines).toBeLessThan(3);
      for (const size of ["5", "10", "20"]) {
        const box = await page
          .getByRole("button", { name: size, exact: true })
          .boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
      }
    });
  }
}

async function practise(page: Page, chars: string) {
  await page.goto(`/writing/practise?chars=${chars}`);
  await expect(page.locator("svg:has(> defs) path").first()).toBeAttached();
}

// Finish comes with the first character written, into room kept for it.
for (const times of [1, 2]) {
  test(`the writing box stays when Finish appears, text ${String(times)}×`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await signedIn(context);
    await practise(page, "八人");
    await write(page, "八");
    await page.getByRole("button", { name: "Now from memory" }).click();
    const box = page.locator("svg:has(> defs)");
    await expect(box.locator("path").first()).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    await scaleText(page, times);
    const top = () =>
      box.evaluate((svg) => svg.getBoundingClientRect().top + scrollY);
    const before = await top();
    const finish = page.getByRole("button", { name: "Finish", exact: true });
    await expect(finish).toBeHidden();
    // How many lines the step's words stand on: all of them, or the level's
    // name alone, whichever kind of space is inside it.
    const lines = (part: "step" | "level") =>
      page
        .locator("header span", { hasText: "FROM MEMORY" })
        .evaluate((span, part) => {
          const text = span.firstChild as Text;
          const range = document.createRange();
          const name = /HSK\s2/.exec(text.data);
          if (!name) throw new Error("no level in the step");
          const whole = part === "step";
          range.setStart(text, whole ? 0 : name.index);
          range.setEnd(text, whole ? text.length : name.index + name[0].length);
          const tops = [...range.getClientRects()].map((r) =>
            Math.round(r.top),
          );
          return new Set(tops).size;
        }, part);
    // One line at the usual size; larger, it is longer than the screen is wide.
    if (times === 1) expect(await lines("step")).toBe(1);
    await write(page, "八");
    await expect(finish).toBeVisible();
    expect(await top()).toBe(before);
    // With doubled text the line breaks inside "HSK 2", were its space a plain
    // one, only from about 400 to 406 px wide.
    if (times === 2) await page.setViewportSize({ width: 402, height: 700 });
    expect(await lines("level")).toBe(1);
  });
}

for (const width of [320, 390]) {
  test(`a character traced, recalled and summed up at ${String(width)} px`, async ({
    context,
    page,
  }) => {
    await signedIn(context);
    await page.setViewportSize({ width, height: 844 });
    await practise(page, "八");
    const status = page.getByRole("status");
    await write(page, "八");
    await expect(status).toHaveText("Clean trace! Ready for Recall");
    expect(await fits(page)).toBe(true);
    await page.getByRole("button", { name: "Now from memory" }).click();
    await expect(page.locator("svg:has(> defs) path").first()).toBeAttached();
    await write(page, "八");
    await expect(status).toHaveText("Perfect from memory!");
    expect(await fits(page)).toBe(true);
    await page.getByRole("button", { name: "Finish session" }).click();
    await expect(
      page.getByRole("heading", { name: "Nice work!" }),
    ).toBeVisible();
    expect(await fits(page)).toBe(true);
    // The history entry holds what was rated, through a reload.
    await page.reload();
    await expect(page.getByText("Trace: 0 mistakes")).toBeVisible();
  });
}

// A row of three lines or more: the box around it grows, and the text does not
// touch its edges.
for (const width of [320, 390]) {
  test(`the summary of a missed character at ${String(width)} px`, async ({
    context,
    page,
  }) => {
    await signedIn(context);
    await page.setViewportSize({ width, height: 844 });
    await practise(page, "八");
    await write(page, "八");
    await page.getByRole("button", { name: "Now from memory" }).click();
    await page.getByRole("button", { name: "I don’t remember" }).click();
    await page.getByRole("button", { name: "Finish session" }).click();
    const row = page.getByRole("button", { name: /In Review mistakes/ });
    const room = await row.evaluate((button) => {
      const box = button.getBoundingClientRect();
      const text = button.querySelector("span > span > span:nth-child(2)");
      if (!text) throw new Error("no words");
      const words = text.getBoundingClientRect();
      return [words.top - box.top, box.bottom - words.bottom];
    });
    for (const side of room) expect(side).toBeGreaterThanOrEqual(10);
    expect(await fits(page)).toBe(true);
  });
}

// The redraw takes away the path a finger came down on, and its lift with it.
test("a box resized under a finger still takes the next one", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await practise(page, "十");
  const finger = await context.newCDPSession(page);
  // Each finger that comes down has a number of its own, as on a real screen.
  let id = 0;
  const touch = (type: string, points: { x: number; y: number }[]) => {
    if (type === "touchStart") id += 1;
    return finger.send("Input.dispatchTouchEvent", {
      type: type as "touchStart",
      touchPoints: points.map((point) => ({ ...point, id })),
    });
  };
  const [first] = await strokesOnScreen(page, "十");
  // On the outline of the first stroke, which is drawn under the finger.
  await touch("touchStart", [first?.[0] ?? { x: 0, y: 0 }]);
  await page.setViewportSize({ width: 320, height: 844 });
  await page.waitForFunction(() => {
    const svg = document.querySelector("svg:has(> defs)");
    return (
      svg?.getAttribute("width") === String(svg?.parentElement?.clientWidth)
    );
  });
  await touch("touchEnd", []);
  for (const [start, ...rest] of await strokesOnScreen(page, "十")) {
    if (!start) continue;
    await touch("touchStart", [start]);
    for (const point of rest) await touch("touchMove", [point]);
    await touch("touchEnd", []);
  }
  await expect(page.getByRole("status")).toContainText("Clean trace!");
});

// design/Writing.dc.html: green for quick handwriting, the mistake tone for the
// review. A contrast theme drops the fills: the cards keep their edges.
test("launcher: the cards' colours, and their edges in forced colours", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await context.route("https://supabase.test/**/review_items*", (route) =>
    route.fulfill({ json: [MISSED] }),
  );
  await page.goto("/writing");
  const card = page.getByRole("link", { name: /Review mistakes/ });
  const quick = page.locator("section").filter({
    has: page.getByRole("heading", { name: "Quick handwriting" }),
  });
  await expect(page.getByText("1 to review")).toBeVisible();
  const green = "rgb(47, 163, 107)";
  await expect(quick).toHaveCSS("border-top-color", green);
  await expect(quick.locator("path").first()).toHaveCSS("stroke", green);
  for (const tinted of [
    card.locator(":scope > span").first(),
    page.getByText("1 to review"),
  ]) {
    await expect(tinted).toHaveCSS("background-color", "rgb(251, 229, 227)");
    await expect(tinted).toHaveCSS("color", "rgb(158, 37, 44)");
  }
  // A line drawing, not a filled shape.
  await expect(card.locator("svg").first()).toHaveCSS("fill", "none");

  await page.emulateMedia({ forcedColors: "active" });
  await expect(card).toHaveCSS("border-top-width", "2px");
  await expect(quick).toHaveCSS("border-top-style", "solid");
});

for (const width of [320, 390]) {
  test(`review mistakes at ${String(width)} px with doubled text fits`, async ({
    context,
    page,
  }) => {
    await signedIn(context);
    await context.route("https://supabase.test/**/review_items*", (route) =>
      route.fulfill({
        json: [
          MISSED,
          { ...MISSED, item_key: "八", last_rating: "good", lapses: 0 },
        ],
      }),
    );
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/writing/review");
    await expect(
      page.getByRole("button", { name: "Practise 1 mistake" }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Upcoming/ }).click();
    await page.evaluate(() => document.fonts.ready);
    await doubleText(page);
    expect(await fits(page)).toBe(true);
  });
}

for (const width of [320, 390]) {
  test(`choose characters at ${String(width)} px with doubled text fits`, async ({
    context,
    page,
  }) => {
    await signedIn(context);
    await context.route("https://supabase.test/**/review_items*", (route) =>
      route.fulfill({ json: [MISSED] }),
    );
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/writing/choose");
    await page.getByRole("button", { name: "Pick due" }).click();
    await page.evaluate(() => document.fonts.ready);
    await doubleText(page);
    expect(await fits(page)).toBe(true);
    const sheet = page.getByRole("dialog", { name: "Filter characters" });
    for (const mode of ["Components", "Look-alikes"]) {
      await page.getByRole("button", { name: /^Filter/ }).click();
      // By key: the sheet takes no tap begun before it could be read.
      await sheet.getByRole("button", { name: mode }).press("Enter");
      expect(await fits(page)).toBe(true);
      await sheet.getByRole("button", { name: "Done" }).press("Enter");
      expect(await fits(page)).toBe(true);
    }
    // The way on stays in view, and Back from the session returns to the picks.
    const start = page.getByRole("button", { name: "Practise 1 character" });
    await expect(start).toBeInViewport();
    await start.click();
    await expect(page).toHaveURL(/practise/);
    await page.goBack();
    await expect(start).toBeVisible();
  });
}

test("review mistakes: the way on stays in view over a long list", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await context.route("https://supabase.test/**/review_items*", (route) =>
    route.fulfill({
      json: Array.from("爱八爸百半边不茶打大的点", (item_key) => ({
        ...MISSED,
        item_key,
      })),
    }),
  );
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/writing/review");
  const start = page.getByRole("button", { name: "Practise 12 mistakes" });
  await expect(start).toBeInViewport({ ratio: 1 });
});

// What keeps the fill under the buttons from showing (ui/Dock).
test("review mistakes: on a wide window the fill matches the page", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await context.route("https://supabase.test/**/review_items*", (route) =>
    route.fulfill({ json: [MISSED] }),
  );
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/writing/review");
  const styles = await page
    .getByRole("button", { name: "Practise 1 mistake" })
    .evaluate((button) => {
      const dock = button.parentElement as Element;
      const fill = getComputedStyle(dock, "::before");
      const pageStyle = getComputedStyle(
        dock.closest("[class*=_page]") as Element,
      );
      return {
        page: pageStyle.backgroundAttachment,
        fill: fill.backgroundAttachment,
        reach: fill.bottom,
      };
    });
  expect(styles).toEqual({ page: "fixed", fill: "fixed", reach: "-20px" });
});

test("choose characters: a tile with the focus stays above the buttons", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await page.setViewportSize({ width: 390, height: 700 });
  await page.goto("/writing/choose");
  const start = page.getByRole("button", { name: /^Select at least/ });
  const tiles = page.locator("button[aria-pressed]");
  await expect(tiles.first()).toBeVisible();
  await tiles.first().focus();
  // Rows enough to reach the foot of the screen and go on past it.
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const at = await page.locator(":focus").boundingBox();
    const top = (await start.boundingBox())?.y ?? 0;
    expect((at?.y ?? 0) + (at?.height ?? 0)).toBeLessThanOrEqual(top);
  }
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
});

// With text twice its size a group's heading is tall, and its button comes to
// the foot of the screen before any of its tiles.
for (const mode of ["Components", "Look-alikes"])
  test(`choose characters: ${mode}, a group's button stays above the buttons`, async ({
    context,
    page,
  }) => {
    await signedIn(context);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/writing/choose");
    const sheet = page.getByRole("dialog", { name: "Filter characters" });
    await page.getByRole("button", { name: /^Filter/ }).click();
    // By key: the sheet takes no tap begun before it could be read.
    await sheet.getByRole("button", { name: mode }).press("Enter");
    await sheet.getByRole("button", { name: "Done" }).press("Enter");
    await expect(sheet).toBeHidden();
    await doubleText(page);
    const start = page.getByRole("button", { name: /^Select at least/ });
    let buttons = 0;
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      const focused = page.locator(":focus");
      const text = (await focused.textContent()) ?? "";
      // The end of the page: the button that is docked.
      if (text.startsWith("Select at least")) break;
      if (/^Pick (all|pair)/.test(text)) buttons++;
      const at = await focused.boundingBox();
      const top = (await start.boundingBox())?.y ?? 0;
      expect((at?.y ?? 0) + (at?.height ?? 0)).toBeLessThanOrEqual(top);
    }
    expect(buttons).toBeGreaterThan(1);
  });

// A contrast theme drops the fills and keeps the colours that are not its own.
test("choose characters in forced colours: the marks and a picked tile", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await context.route("https://supabase.test/**/review_items*", (route) =>
    route.fulfill({ json: [MISSED] }),
  );
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/writing/choose");
  const tile = page.getByRole("button", { name: /, mistake$/ });
  const dot = tile.locator("[data-status]");
  const background = await tile.evaluate(
    (e) => getComputedStyle(e).backgroundColor,
  );
  await expect(dot).not.toHaveCSS("background-color", background);
  await tile.click();
  const color = await tile.evaluate((e) => getComputedStyle(e).color);
  await expect(tile.locator("span")).toHaveCount(3);
  for (const words of await tile.locator("span").all())
    await expect(words).toHaveCSS("color", color);
});

test("choose characters: the three marks differ in shape", async ({
  context,
  page,
}) => {
  await signedIn(context);
  const good = { ...MISSED, last_rating: "good", lapses: 0 };
  await context.route("https://supabase.test/**/review_items*", (route) =>
    route.fulfill({
      json: [
        MISSED,
        { ...good, item_key: "八" },
        {
          ...good,
          item_key: "爱",
          interval_days: 30,
          due_at: "2999-03-02T00:00:00+00:00",
        },
      ],
    }),
  );
  await page.goto("/writing/choose");
  const shape = async (status: string) =>
    page
      .getByRole("button", { name: new RegExp(`, ${status}$`) })
      .locator("[data-status]")
      .evaluate((mark) => {
        const { backgroundColor, borderRadius, transform } =
          getComputedStyle(mark);
        const filled = backgroundColor !== "rgba(0, 0, 0, 0)";
        return { filled, round: borderRadius !== "0px", transform };
      });
  const none = "none";
  expect(await shape("mistake")).toEqual({
    filled: true,
    round: true,
    transform: none,
  });
  expect(await shape("due for review")).toEqual({
    filled: false,
    round: true,
    transform: none,
  });
  const mastered = await shape("mastered");
  expect(mastered).toMatchObject({ filled: true, round: false });
  expect(mastered.transform).not.toBe(none);
});

for (const width of [320, 390]) {
  test(`sentence practice at ${String(width)} px with doubled text fits`, async ({
    context,
    page,
  }) => {
    await signedIn(context);
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/writing/sentences");
    const box = page.getByRole("textbox", { name: "Your sentence" });
    await expect(box).toBeVisible();
    // The picture is served by the app.
    const picture = page.locator("img");
    await expect
      .poll(() => picture.evaluate((e: HTMLImageElement) => e.naturalWidth))
      .toBeGreaterThan(0);
    // The line that says why Compare did nothing takes no room while empty.
    await expect(page.getByRole("status")).toHaveCSS("margin", "0px");
    await box.fill("我们一起喝茶。");
    await page.evaluate(() => document.fonts.ready);
    await doubleText(page);
    expect(await fits(page)).toBe(true);
    await page
      .getByRole("button", { name: "Compare with a model sentence" })
      .click();
    await expect(page.getByText("One way to say it")).toBeVisible();
    expect(await fits(page)).toBe(true);
  });
}

// The comparison is taller than a phone: the way on stays in view.
test("the button after comparing is on the screen of a phone", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/writing/sentences");
  await page.getByRole("textbox").fill("我们一起学习。");
  await page
    .getByRole("button", { name: "Compare with a model sentence" })
    .click();
  const next = page.getByRole("button", { name: /^(Next|Finish)$/ });
  await expect(next).toBeInViewport({ ratio: 1 });
});

// A double press on the last button of a session, or of its end, does one thing.
test("a double press on Finish stays, and on Back to Writing stops there", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await page.goto("/writing");
  await page.getByRole("link", { name: /^Sentences/ }).click();
  const next = page.getByRole("button", { name: /^(Next|Finish)$/ });
  const finish = page.getByRole("button", { name: "Finish" });
  while (!(await finish.isVisible())) {
    await page.getByRole("textbox").fill("我们一起喝茶。");
    await page
      .getByRole("button", { name: "Compare with a model sentence" })
      .click();
    await expect(next).toBeVisible();
    if (await finish.isVisible()) break;
    await next.click();
  }
  await finish.dblclick();
  const done = page.getByText(/^You wrote \d sentences?\.$/);
  await expect(done).toBeVisible();
  // The header's Back has the same name and comes first.
  const back = page.getByRole("button", { name: "Back to Writing" }).last();
  // The second press of a double press on Finish, where it lands on the button.
  await back.hover();
  await page.mouse.down({ clickCount: 2 });
  await page.mouse.up({ clickCount: 2 });
  await expect(done).toBeVisible();
  await back.dblclick();
  await expect(page.getByRole("link", { name: /^Sentences/ })).toBeVisible();
  await expect(page).toHaveURL(/\/writing$/);
});
