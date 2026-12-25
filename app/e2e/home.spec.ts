// Home in a real browser, signed in: design/Main.dc.html, docs/account.md §8.

import { expect, test, type Page } from "@playwright/test";
import { signedIn } from "./learner";
import { doubleText } from "./text";

const LONG = "Maximiliano de la Santísima Trinidad Ruiz";

async function open(page: Page, width: number, name?: string) {
  await page.setViewportSize({ width, height: 844 });
  await signedIn(page.context(), name);
  await page.goto("/");
  await page.getByRole("heading", { name: /^HSK 2 · / }).waitFor();
  await page.evaluate(() => document.fonts.ready);
}

// Words of the tiles and the orb that the orb covers, that leave their own
// tile or box, or that have a word broken in two.
const faults = (page: Page) =>
  page.evaluate(() => {
    const nav = document.querySelector("nav");
    const orb = nav?.querySelector("li:last-child > *");
    if (!nav || !orb) return ["no tiles"];
    const circle = orb.getBoundingClientRect();
    const x = circle.left + circle.width / 2;
    const y = circle.top + circle.height / 2;
    return Array.from(nav.querySelectorAll<HTMLElement>("span span")).flatMap(
      (element) => {
        const box = element.getBoundingClientRect();
        const holder = element.closest("li")?.getBoundingClientRect();
        // The nearest point of the words to the orb's centre.
        const near = Math.hypot(
          Math.max(box.left - x, 0, x - box.right),
          Math.max(box.top - y, 0, y - box.bottom),
        );
        const found = [];
        // A word cut over two lines has a box on each.
        for (const node of element.childNodes) {
          if (node.nodeType !== Node.TEXT_NODE) continue;
          for (const word of (node.textContent ?? "").matchAll(/[A-Za-z]+/g)) {
            const range = document.createRange();
            range.setStart(node, word.index);
            range.setEnd(node, word.index + word[0].length);
            if (range.getClientRects().length > 1) found.push("broken word");
          }
        }
        if (!orb.contains(element) && near < circle.width / 2)
          found.push("under the orb");
        if (
          !holder ||
          box.left < holder.left - 1 ||
          box.right > holder.right + 1 ||
          box.top < holder.top - 1 ||
          box.bottom > holder.bottom + 1
        )
          found.push("outside its tile");
        return found.map((fault) => `${element.textContent}: ${fault}`);
      },
    );
  });

const sideways = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );

for (const width of [320, 390])
  for (const larger of [false, true])
    test(`every word of Home is in view at ${String(width)} px${larger ? " with doubled text" : ""}`, async ({
      page,
    }) => {
      await open(page, width);
      if (larger) await doubleText(page);
      expect(await faults(page)).toEqual([]);
      expect(await sideways(page)).toBe(0);
      const orb = await page.locator("nav li:last-child > *").boundingBox();
      expect(orb?.x).toBeGreaterThanOrEqual(0);
      expect((orb?.x ?? 0) + (orb?.width ?? width)).toBeLessThanOrEqual(width);
    });

// docs/account.md §8: a long name is cut, and the greeting keeps its line.
for (const larger of [false, true])
  test(`a long name is cut with an ellipsis${larger ? ", text doubled" : ""}`, async ({
    page,
  }) => {
    await open(page, 320, LONG);
    if (larger) await doubleText(page);
    const name = page.locator("header bdi");
    expect(
      await name.evaluate((element) => [
        getComputedStyle(element).textOverflow,
        element.scrollWidth > element.clientWidth,
      ]),
    ).toEqual(["ellipsis", true]);
    const hello = page.getByText("nǐ hǎo");
    await expect(hello).toBeInViewport({ ratio: 1 });
    expect((await hello.boundingBox())?.y).toBeCloseTo(
      (await name.boundingBox())?.y ?? 0,
      -1,
    );
    expect(await sideways(page)).toBe(0);
  });

test("the heading has no ring, and the tiles' brush font is there", async ({
  page,
}) => {
  await open(page, 390);
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toBeFocused();
  await expect(heading).toHaveCSS("outline-style", "none");
  // 汇 has a font file of its own.
  expect(
    await page.evaluate(async () => {
      const faces = await document.fonts.load('44px "Ma Shan Zheng"', "汇");
      return faces.map((face) => [face.unicodeRange, face.status]);
    }),
  ).toContainEqual(["U+6C47", "loaded"]);
});
