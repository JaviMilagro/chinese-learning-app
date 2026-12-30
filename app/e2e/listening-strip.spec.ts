// The strip of segments follows the line being heard (docs/listening.md §8), in
// a real browser: what is in view, and that the page stays where it is.

import { expect, test, type Page } from "@playwright/test";
import { atLevel3 } from "./learner";

// The clips' players are never in the page: the one that was played is kept, to
// move its sound on.
async function open(page: Page) {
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
  // Six lines, of which a 320 px screen shows five.
  await page.goto("/listening/clip?clip=hsk3-dialogue-office");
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

// Moves the sound into the last line, at the speed of the clip.
async function reachLast(page: Page) {
  const at = await segment(page, 6).getAttribute("aria-label");
  const [minutes = 0, seconds = 0] = (at?.split("at ")[1] ?? "")
    .split(":")
    .map(Number);
  await page.evaluate(
    (to) => {
      (window as unknown as { sound: HTMLMediaElement }).sound.currentTime = to;
    },
    minutes * 60 + seconds + 1,
  );
  await expect(segment(page, 6)).toHaveAttribute("aria-current", "true");
}

test.use({ viewport: { width: 320, height: 640 } });
test.beforeEach(async ({ context }) => atLevel3(context));

test("the line being heard comes into view, and the page stays", async ({
  page,
}) => {
  await open(page);
  await play(page);
  await expect(segment(page, 6)).not.toBeInViewport({ ratio: 1 });
  // The strip is partly off the top, where scrolling it into view would show.
  await page.evaluate(() => {
    const box = document.querySelector('[aria-label="Lines of the clip"]');
    scrollBy(0, (box?.getBoundingClientRect().top ?? 0) + 30);
  });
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
