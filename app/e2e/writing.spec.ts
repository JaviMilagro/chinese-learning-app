// The Writing launcher in a real browser: what only layout can say.

import { expect, test, type Page } from "@playwright/test";
import { signedIn } from "./learner";
import { doubleText } from "./text";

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
