// The Bubbles game in a real browser (docs/vocabulary.md 5.7).

import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { heard, listen } from "./toneGame";

const CARDS = [1, 2, 3]
  .flatMap(
    (level) =>
      JSON.parse(
        readFileSync(`../data/content/words/hsk${String(level)}.json`, "utf8"),
      ) as { word: string; say: string | null; audio: { word: string } }[],
    // Not those recorded inside a phrase, whose clip is the phrase's too.
  )
  .filter((card) => card.say === null);

test.beforeEach(async ({ context, page }) => {
  await signedIn(context);
  await listen(page);
});

const group = (page: Page) => page.getByRole("group", { name: "Words" });
const bubbles = (page: Page) => group(page).getByRole("button");
const open = async (page: Page) => {
  await page.goto("/vocabulary/games/bubbles");
  await expect(bubbles(page).first()).toBeEnabled();
};

// The word being asked, told by the clip that last sounded.
async function asked(page: Page) {
  let word: string | undefined;
  await expect
    .poll(async () => {
      const last = (await heard(page)).at(-1);
      const taps = await page.evaluate(() => window.taps);
      word =
        last?.taps === taps
          ? CARDS.find((card) => card.audio.word === last.src)?.word
          : undefined;
      return word !== undefined;
    })
    .toBe(true);
  return word as string;
}

// Where the bubble of the asked word stands among them.
async function target(page: Page) {
  await expect(bubbles(page).first()).toBeEnabled();
  const word = await asked(page);
  const names = await bubbles(page).locator('[lang="zh-CN"]').allTextContents();
  expect(names).toContain(word);
  return { at: names.indexOf(word), count: names.length };
}

// A bubble moves, so it is tapped where it is.
const tap = (page: Page, at: number) =>
  bubbles(page).nth(at).click({ force: true });
const next = (page: Page) => page.getByRole("button", { name: "Next" }).click();

// No two come closer than their sway.
const apart = async (page: Page) => {
  const boxes = await bubbles(page).evaluateAll((all) =>
    all.map((bubble) => {
      const { x, y, width } = bubble.getBoundingClientRect();
      return { x: x + width / 2, y: y + width / 2, width };
    }),
  );
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1))
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.width + 8);
};

for (const width of [390, 320])
  test(`from Games to a whole round of Bubbles, ${String(width)} wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/vocabulary/games");
    await fits(page);
    await page.getByRole("link", { name: /^Bubbles/ }).click();
    await expect(page.getByText("BUBBLES · HSK 2")).toBeVisible();
    await expect(bubbles(page)).toHaveCount(3);
    await fits(page);
    await apart(page);
    const first = await target(page);
    await tap(page, (first.at + 1) % first.count);
    await expect(page.getByRole("button", { name: "Hear both" })).toBeVisible();
    await fits(page);
    await next(page);
    for (let i = 1; i < 10; i++) {
      await tap(page, (await target(page)).at);
      await expect(page.getByRole("heading", { level: 2 })).toHaveText(
        "✓ Correct",
      );
      if (i === 1) await fits(page);
      await next(page);
    }
    await expect(page.getByText("BUBBLES · HSK 2 · AGAIN")).toBeVisible();
    await expect(group(page)).toHaveAttribute("data-motion", "still");
    await tap(page, (await target(page)).at);
    await next(page);
    await expect(page.getByRole("listitem")).toHaveCount(10);
    await fits(page);
  });

test("the longest pinyin stays inside the smallest bubble", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await open(page);
  // Put the longest of HSK 1 and 2 on each bubble.
  await bubbles(page).evaluateAll((all) => {
    for (const bubble of all) {
      const [word, pinyin] = bubble.children as unknown as HTMLElement[];
      if (word) word.textContent = "中学生";
      if (!pinyin) continue;
      pinyin.textContent = "zhōngxuéshēng";
      pinyin.dataset.long = "true";
      bubble.setAttribute("data-size", "3");
    }
  });
  await fits(page);
});

test("left alone, the bubbles rise and the word floats away", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(group(page)).toHaveAttribute("data-motion", "rise");
  const top = async () => (await group(page).boundingBox())?.y ?? 0;
  const from = await top();
  await expect.poll(top).toBeLessThan(from - 20);
  // Step 1 takes 12 seconds to the top.
  await expect(
    page.getByRole("heading", { name: "It floated away" }),
  ).toBeVisible({
    timeout: 20_000,
  });
  await fits(page);
  await page.getByRole("button", { name: "Keep bubbles still" }).click();
  await next(page);
  await expect(group(page)).toHaveAttribute("data-motion", "still");
  // Kept on the device.
  await page.reload();
  await expect(group(page)).toHaveAttribute("data-motion", "still");
  await expect(page.getByRole("button", { name: "Still" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("on a phone on its side they rest, every one in reach", async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await open(page);
  await expect(group(page)).toHaveAttribute("data-low", "");
  await expect(group(page)).toHaveCSS("animation-name", "none");
  await tap(page, (await target(page)).at);
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("✓ Correct");
});

test("with less motion asked for, nothing moves and there is no switch", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(group(page)).toHaveAttribute("data-motion", "still");
  await expect(page.getByRole("group", { name: "Bubbles" })).toHaveCount(0);
  await expect(bubbles(page).first()).toHaveCSS("animation-name", "none");
});

test("the keyboard's focus stops the rise", async ({ page }) => {
  await open(page);
  await expect(group(page)).toHaveAttribute("data-motion", "rise");
  // The speaker, the switch's two, and the first bubble.
  await page.getByRole("button", { name: "Still" }).focus();
  await page.keyboard.press("Tab");
  await expect(bubbles(page).first()).toBeFocused();
  await expect(group(page)).toHaveCSS("animation-play-state", "paused");
  // Their sway too.
  await expect(bubbles(page).first()).toHaveCSS(
    "animation-play-state",
    "paused",
  );
});

// Waits until the rise has taken the group up by `by` pixels.
const risen = async (page: Page, by: number) => {
  await expect(group(page)).toHaveAttribute("data-motion", "rise");
  const top = async () => (await group(page).boundingBox())?.y ?? 0;
  const from = await top();
  await expect.poll(top, { timeout: 15_000 }).toBeLessThan(from - by);
};

test("a right tap while they rise leaves them where they are", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  const { at } = await target(page);
  await risen(page, 80);
  const before = (await group(page).boundingBox())?.y ?? 0;
  // Read as the answer is taken: the card soon replaces the group.
  await group(page).evaluate((box) => {
    new MutationObserver(() => {
      document.body.dataset.rise = getComputedStyle(box).animationPlayState;
    }).observe(box, { attributeFilter: ["data-answered"] });
  });
  await tap(page, at);
  await expect(group(page)).toHaveAttribute("data-answered", "true");
  const after = (await group(page).boundingBox())?.y ?? 0;
  expect(Math.abs(after - before)).toBeLessThan(20);
  await expect(page.locator("body")).toHaveAttribute("data-rise", "paused");
  await expect(page.getByRole("heading", { level: 2 })).toHaveText("✓ Correct");
});

// Where the bubbles stand against the pond that clips them.
const inPond = (page: Page) =>
  group(page).evaluate((box) => {
    const pond = (box.parentElement as HTMLElement).getBoundingClientRect();
    return [...box.querySelectorAll("button")].every((bubble) => {
      const { top, bottom } = bubble.getBoundingClientRect();
      return top >= pond.top - 1 && bottom <= pond.bottom + 1;
    });
  });

test("a turn of the phone during the rise keeps them in the pond", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await risen(page, 120);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(group(page)).toHaveAttribute("data-low", "");
  expect(await inPond(page)).toBe(true);
  // Upright again, they rise from the foot.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(group(page)).not.toHaveAttribute("data-low");
  await risen(page, 20);
});

// How long the group has been rising, in milliseconds.
const risingFor = (page: Page) =>
  group(page).evaluate((box) => Number(box.getAnimations()[0]?.currentTime));

test("after a turn of the phone the bubbles start from the foot", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect
    .poll(() => risingFor(page), { timeout: 10_000 })
    .toBeGreaterThan(5000);
  await page.setViewportSize({ width: 390, height: 700 });
  await expect
    .poll(() => risingFor(page), { timeout: 3000 })
    .toBeLessThan(4000);
});

test("at the top of the rise no bubble is cut off", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await expect(group(page)).toHaveAttribute("data-motion", "rise");
  // Taken to the end of the rise at once, and held there.
  await group(page).evaluate((box) => {
    for (const animation of box.getAnimations()) {
      animation.pause();
      animation.currentTime = 11_990;
    }
  });
  expect(await inPond(page)).toBe(true);
});

test("every bubble word's clip is asked for as the round begins", async ({
  page,
}) => {
  const fetched = new Set<string>();
  page.on("request", (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith("/audio/"))
      fetched.add(pathname.replace("/audio/", ""));
  });
  await open(page);
  // Ten words among three: far more than the one asked.
  await expect.poll(() => fetched.size).toBeGreaterThan(15);
  const names = await bubbles(page).locator('[lang="zh-CN"]').allTextContents();
  for (const name of names)
    expect(
      CARDS.some((card) => card.word === name && fetched.has(card.audio.word)),
    ).toBe(true);
});

test("where sound waits for a tap, the speaker asks for it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its own element below
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      return window.taps > 0
        ? play.call(this)
        : Promise.reject(new DOMException("no tap", "NotAllowedError"));
    };
  });
  await page.goto("/vocabulary/games/bubbles");
  await expect(bubbles(page).first()).toBeDisabled();
  await fits(page);
  await page.getByRole("button", { name: "Tap to hear" }).click();
  await expect(bubbles(page).first()).toBeEnabled();
});

test("offline with no sound on the device, it says so", async ({
  context,
  page,
}) => {
  // Once with a connection, for the game itself; no clip is kept, as the
  // development server has no service worker.
  await open(page);
  await page.getByRole("button", { name: "Back to Games" }).click();
  await context.setOffline(true);
  await page.getByRole("link", { name: /^Bubbles/ }).click();
  await expect(page.getByText("Connect once to get the sounds.")).toBeVisible();
});
