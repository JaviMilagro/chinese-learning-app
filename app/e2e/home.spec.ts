// Home in a real browser, signed in: design/Main.dc.html, docs/account.md §8.

import { boxes } from "./boxes";
import { expect, test, type Page } from "@playwright/test";
import { signedIn } from "./learner";
import { doubleText, scaleText } from "./text";

const LONG = "Maximiliano de la Santísima Trinidad Ruiz";

async function open(page: Page, width: number, name?: string) {
  await page.setViewportSize({ width, height: 844 });
  await signedIn(page.context(), name);
  await page.goto("/");
  await page.getByText("nǐ hǎo").waitFor();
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

// The tiles stack by whether the names fit side by side. Every width of a
// phone against every text size up to where they always stack: nothing wrong
// with a word, and no stacking where "Vocabulary" had room.
test("the tiles stack when a name does not fit, and only then", async ({
  page,
}) => {
  test.setTimeout(300_000);
  await open(page, 390);
  const wrong: string[] = [];
  for (let width = 280; width <= 430; width += 3) {
    await page.setViewportSize({ width, height: 844 });
    for (let percent = 100; percent <= 130; percent += 2) {
      // The sizes follow the width, so each start is from the style sheet's.
      await page.evaluate(() => {
        for (const element of document.querySelectorAll<HTMLElement>("body *"))
          element.style.fontSize = "";
      });
      await scaleText(page, percent / 100);
      const at = `${String(width)} px, ${String(percent)}%`;
      for (const fault of await faults(page)) wrong.push(`${at}: ${fault}`);
      const spare = await page.locator("nav ul").evaluate((list) => {
        const name = Array.from(list.querySelectorAll("span")).find(
          (span) => span.textContent === "Vocabulary",
        );
        if (!name) return null;
        const range = document.createRange();
        range.selectNodeContents(name);
        const stacked =
          getComputedStyle(list).gridTemplateColumns.split(" ").length === 1;
        // Side by side, a name has half the list less the gap and the tile's
        // own 30px.
        const room = (list.clientWidth - 12) / 2 - 30;
        return stacked ? room - range.getBoundingClientRect().width : -1;
      });
      if (spare === null || spare > 3) wrong.push(`${at}: stacked, with room`);
    }
  }
  expect(wrong).toEqual([]);
});

test("at 390 px and text 1.1 times the tiles keep their drawings", async ({
  page,
}) => {
  await open(page, 390);
  await scaleText(page, 1.1);
  const columns = await page
    .locator("nav ul")
    .evaluate((list) => getComputedStyle(list).gridTemplateColumns);
  expect(columns.split(" ")).toHaveLength(2);
  await expect(page.locator("nav li svg").first()).toBeVisible();
});

for (const width of [280, 320, 334, 350, 354, 375, 385, 390, 394, 430])
  for (const times of [1, 1.05, 1.1, 1.3, 2])
    test(`every word of Home is in view at ${String(width)} px, text ${String(times)} times`, async ({
      page,
    }) => {
      await open(page, width);
      await scaleText(page, times);
      expect(await faults(page)).toEqual([]);
      expect(await sideways(page)).toBe(0);
      const orb = await page.locator("nav li:last-child > *").boundingBox();
      expect(orb?.x).toBeGreaterThanOrEqual(0);
      expect((orb?.x ?? 0) + (orb?.width ?? width)).toBeLessThanOrEqual(width);
    });

// The design: two tiles side by side at the usual text size.
for (const width of [320, 360, 390, 430])
  test(`the tiles are two by two at ${String(width)} px`, async ({ page }) => {
    await open(page, width);
    const columns = await page
      .locator("nav ul")
      .evaluate((list) => getComputedStyle(list).gridTemplateColumns);
    expect(columns.split(" ")).toHaveLength(2);
  });

// docs/account.md §8: a long name is cut, and the greeting stays whole.
const cut = (element: Element) => [
  getComputedStyle(element).textOverflow,
  element.scrollWidth > element.clientWidth,
];

test("a long name is cut with an ellipsis, on the greeting's line", async ({
  page,
}) => {
  await open(page, 320, LONG);
  const name = page.locator("header bdi");
  expect(await name.evaluate(cut)).toEqual(["ellipsis", true]);
  const hello = page.getByText("nǐ hǎo");
  await expect(hello).toBeInViewport({ ratio: 1 });
  const [greeted, named] = await boxes(hello, name);
  expect(greeted?.y).toBeCloseTo(named?.y ?? 0, -1);
  expect(await sideways(page)).toBe(0);
});

// Where one line would leave the name under four letters' room, the rest of
// the greeting goes below.
test("with doubled text the name keeps its room and the rest goes below", async ({
  page,
}) => {
  await open(page, 320, LONG);
  await doubleText(page);
  const name = page.locator("header bdi");
  expect(await name.evaluate(cut)).toEqual(["ellipsis", true]);
  const hello = page.getByText("nǐ hǎo");
  const [box, below] = await boxes(name, hello);
  const size = await name.evaluate((e) =>
    parseFloat(getComputedStyle(e).fontSize),
  );
  expect(box?.width).toBeGreaterThanOrEqual(4 * size);
  await expect(hello).toBeInViewport({ ratio: 1 });
  expect(below?.y).toBeGreaterThan(box?.y ?? 0);
  expect(await sideways(page)).toBe(0);
});

// 195 px is a 390 px phone zoomed to 200%.
for (const [width, times] of [
  [195, 1],
  [320, 2],
] as const)
  test(`a short name is whole at ${String(width)} px, text ${String(times)} times`, async ({
    page,
  }) => {
    await open(page, width, "Maya");
    await scaleText(page, times);
    const name = page.locator("header bdi");
    await expect(name).toBeInViewport({ ratio: 1 });
    expect(await name.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
  });

test("the dot has a space before it, and never starts a line with one", async ({
  page,
}) => {
  await open(page, 320, "Maya");
  const gap = () =>
    page.locator("header p").evaluate((line) => {
      const [, name, tail] = Array.from(line.children, (part) =>
        part.getBoundingClientRect(),
      );
      if (!name || !tail) return null;
      return tail.top < name.bottom - 2
        ? tail.left - name.right
        : tail.left - line.getBoundingClientRect().left;
    });
  expect(await gap()).toBeGreaterThan(2);
  await doubleText(page);
  expect(await gap()).toBeCloseTo(0, 0);
  expect(await page.locator("header p > span").last().textContent()).toBe(
    "· nǐ hǎo",
  );
});

test("a short name's box is no wider than the name", async ({ page }) => {
  await open(page, 390, "Maya");
  const spare = await page.locator("header bdi").evaluate((name) => {
    const text = document.createRange();
    text.selectNodeContents(name);
    return (
      name.getBoundingClientRect().width - text.getBoundingClientRect().width
    );
  });
  expect(spare).toBeLessThan(1);
});

test("the greeting's words stand on one baseline", async ({ page }) => {
  await open(page, 390);
  // An empty box of no height stands on the baseline of the text before it.
  const baselines = await page.locator("header p").evaluate((line) =>
    Array.from(line.children, (part) => {
      const mark = document.createElement("i");
      mark.style.cssText = "display:inline-block;height:0";
      part.append(mark);
      return Math.round(mark.getBoundingClientRect().top);
    }),
  );
  expect(baselines).toHaveLength(3);
  expect(new Set(baselines).size).toBe(1);
});

test("the tiles do not move as the learner's name arrives", async ({
  page,
}) => {
  await signedIn(page.context());
  let answer: () => void = () => undefined;
  const held = new Promise<void>((release) => {
    answer = release;
  });
  await page.route("https://supabase.test/**/profiles*", async (route) => {
    await held;
    await route.fallback();
  });
  await page.goto("/");
  const tiles = page.getByRole("navigation", { name: "Sections" });
  await tiles.waitFor();
  await page.evaluate(() => document.fonts.ready);
  const before = (await tiles.boundingBox())?.y;
  await expect(page.getByText("nǐ hǎo")).toHaveCount(0);
  answer();
  await page.getByText("nǐ hǎo").waitFor();
  expect((await tiles.boundingBox())?.y).toBe(before);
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

// What GET /health of the stand-in server says is open.
const serverOpens = (page: Page, ...open: string[]) =>
  page.route("https://api.test/health", (route) =>
    route.fulfill({
      json: { ok: true, open },
      headers: { "access-control-allow-origin": "*" },
    }),
  );
const orbPicture = (page: Page) =>
  page.locator("nav canvas").evaluate((c: HTMLCanvasElement) => c.toDataURL());
// Longer than several of the orb's frames.
const later = (page: Page) => page.waitForTimeout(300);

// Hit testing passes through the orb, so it is made to answer while asked.
const nameOnTop = async (page: Page) => {
  const style = await page.addStyleTag({
    content: "nav * { pointer-events: auto !important; }",
  });
  const onTop = await page
    .getByText("Talk To Me", { exact: true })
    .evaluate((name) => {
      const box = name.getBoundingClientRect();
      return name.contains(
        document.elementFromPoint(
          box.x + box.width / 2,
          box.y + box.height / 2,
        ),
      );
    });
  await style.evaluate((node) => {
    node.parentNode?.removeChild(node);
  });
  return onTop;
};

test("Talk To Me open: the orb and its name lead to the start screen", async ({
  page,
}) => {
  await serverOpens(page, "talk");
  await open(page, 390);
  const tile = page.getByRole("link", { name: "Talk To Me", exact: true });
  await expect(tile).toBeVisible();
  const first = await orbPicture(page);
  await later(page);
  expect(await orbPicture(page)).not.toBe(first);
  expect(await nameOnTop(page)).toBe(true);
  expect(await faults(page)).toEqual([]);
  await page.screenshot({ path: "test-results/home-talk-open.png" });
  await tile.click();
  await expect(
    page.getByRole("button", { name: "Start talking" }),
  ).toBeVisible();
});

test("Talk To Me closed: coming soon, no link, and a still orb on request", async ({
  page,
}) => {
  await serverOpens(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, 390);
  await expect(page.locator("nav li").last()).toHaveText(
    "Talk To MeComing soon",
  );
  await expect(page.getByRole("link", { name: /Talk To Me/ })).toHaveCount(0);
  await later(page);
  const first = await orbPicture(page);
  await later(page);
  expect(await orbPicture(page)).toBe(first);
  expect(await nameOnTop(page)).toBe(true);
  expect(await faults(page)).toEqual([]);
  await page.screenshot({ path: "test-results/home-talk-closed.png" });
});
