// The strip of segments follows the line being heard (docs/listening.md §8), in
// a real browser: what is in view, and that the page stays where it is.

import { expect, test, type Page } from "@playwright/test";
import { atLevel3 } from "./learner";

// The clips' players are never in the page: the one that was played is kept, to
// move its sound on.
async function open(page: Page, clip = "hsk3-dialogue-office") {
  await page.addInitScript(() => {
    const play = Object.getOwnPropertyDescriptor(
      HTMLMediaElement.prototype,
      "play",
    )?.value as () => Promise<void>;
    HTMLMediaElement.prototype.play = function () {
      (window as unknown as { sound: HTMLMediaElement }).sound = this;
      return play.call(this);
    };
  });
  // The one by default has six lines, of which a 320 px screen shows five.
  await page.goto(`/listening/clip?clip=${clip}`);
}

const strip = (page: Page) =>
  page.getByRole("group", { name: "Lines of the clip" });
const segment = (page: Page, line: number) =>
  strip(page).getByRole("button", {
    name: new RegExp(`^Line ${String(line)} of`),
  });
const scrolled = (page: Page) => strip(page).evaluate((box) => box.scrollLeft);
const behaviour = (page: Page) =>
  strip(page).evaluate((box) => getComputedStyle(box).scrollBehavior);

async function play(page: Page) {
  await page.getByRole("button", { name: "Play clip" }).click();
  await expect(page.getByText("Playing… · 1×")).toBeVisible();
}

// Moves the sound into a line, at the speed of the clip.
async function moveTo(page: Page, line: number) {
  const at = await segment(page, line).getAttribute("aria-label");
  const [minutes = 0, seconds = 0] = (at?.split("at ")[1] ?? "")
    .split(":")
    .map(Number);
  await page.evaluate(
    (to) => {
      (window as unknown as { sound: HTMLMediaElement }).sound.currentTime = to;
    },
    minutes * 60 + seconds + 1,
  );
  await expect(segment(page, line)).toHaveAttribute("aria-current", "true");
}

const reachLast = (page: Page) => moveTo(page, 6);

test.use({ viewport: { width: 320, height: 640 } });
test.beforeEach(async ({ context }) => atLevel3(context));

test("the line being heard comes into view, and the page stays", async ({
  page,
}) => {
  await open(page);
  await play(page);
  await expect(segment(page, 6)).not.toBeInViewport({ ratio: 1 });
  // A low screen, so that the strip can be partly off the top, where scrolling
  // it into view would move the page.
  await page.setViewportSize({ width: 320, height: 320 });
  await strip(page).evaluate((box) => {
    scrollBy(0, box.getBoundingClientRect().top + 30);
  });
  const top = () =>
    strip(page).evaluate((box) => box.getBoundingClientRect().top);
  expect(await top()).toBeLessThan(0);
  const down = await page.evaluate(() => scrollY);
  expect(down).toBeGreaterThan(0);
  expect(await behaviour(page)).toBe("smooth");
  await reachLast(page);
  await expect
    .poll(async () => {
      const [box, last] = await Promise.all([
        strip(page).boundingBox(),
        segment(page, 6).boundingBox(),
      ]);
      return (
        (last?.x ?? 0) + (last?.width ?? 0) <=
        (box?.x ?? 0) + (box?.width ?? 0) + 0.5
      );
    })
    .toBe(true);
  expect(await page.evaluate(() => scrollY)).toBe(down);
});

test("a strip scrolled by hand is left there", async ({ page }) => {
  await open(page);
  await play(page);
  await reachLast(page);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(0);
  // Back to the start by hand: the last line is out of view, and stays so.
  await strip(page).hover();
  await page.mouse.wheel(-1000, 0);
  await expect.poll(() => scrolled(page)).toBe(0);
  await page.evaluate(() => {
    (window as unknown as { sound: HTMLMediaElement }).sound.currentTime += 1;
  });
  await page.getByRole("button", { name: "Pause clip" }).click();
  expect(await scrolled(page)).toBe(0);
  // Playing again is asking for it.
  await play(page);
  await expect.poll(() => scrolled(page)).toBeGreaterThan(0);
});

test("under reduced motion it jumps", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  expect(await behaviour(page)).toBe("auto");
  await play(page);
  await reachLast(page);
  expect(await scrolled(page)).toBeGreaterThan(0);
});

test("a strip scrolled with the keyboard is left there", async ({ page }) => {
  await open(page, "hsk3-morning-headache");
  await play(page);
  await segment(page, 1).focus();
  for (let press = 1; press < 12; press++) await page.keyboard.press("Tab");
  await expect(segment(page, 12)).toBeFocused();
  // The focus has scrolled the strip to its end.
  await expect(segment(page, 1)).not.toBeInViewport();
  await expect(segment(page, 12)).toBeInViewport();
  // Its glide comes to rest.
  let at = 0;
  await expect
    .poll(async () => {
      const before = at;
      at = await scrolled(page);
      return at > 0 && at === before;
    })
    .toBe(true);
  await moveTo(page, 2);
  // Time for a glide, had one started.
  await page.waitForTimeout(1000);
  await expect(segment(page, 12)).toBeInViewport();
  expect(await scrolled(page)).toBe(at);
});

test("a turned phone keeps the line being heard in view", async ({ page }) => {
  await page.setViewportSize({ width: 640, height: 320 });
  await open(page, "hsk3-morning-headache");
  await play(page);
  await moveTo(page, 12);
  await expect(segment(page, 12)).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 320, height: 640 });
  await expect(segment(page, 12)).toBeInViewport({ ratio: 1 });
});
