// The Writing launcher in a real browser: what only layout can say.

import { expect, test, type Page } from "@playwright/test";
import { signedIn } from "./learner";
import { doubleText } from "./text";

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
      await page.setViewportSize({ width, height: 700 });
      await page.goto("/writing");
      const start = page.getByRole("button", { name: "Start writing" });
      await expect(start).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await grow(page);
      expect(await fits(page)).toBe(true);
      for (const size of ["5", "10", "20"]) {
        const box = await page
          .getByRole("button", { name: size, exact: true })
          .boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(44);
      }
    });
  }
}
