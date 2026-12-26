// Listening in a real browser, from the hub to the review, online and with no
// connection (docs/listening.md §3, §8). The database is answered here, at the
// address the app is given: no real project is touched.

import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { preview, type PreviewServer } from "vite";
import { builtApp } from "./built";
import { signedIn } from "./learner";

interface Clip {
  id: string;
  titleEn: string;
  audio: { full: string; lines: Record<string, string> };
  questions: { correct: number; spoken?: { src: string } }[];
}
const clips = JSON.parse(
  readFileSync("../data/content/listening/clips.json", "utf8"),
) as Clip[];
const found = clips.find((clip) => clip.id === "hsk2-subway");
if (!found) throw new Error("no clip");
const subway = found;
const recordings = [
  subway.audio.full,
  ...Object.values(subway.audio.lines),
  ...subway.questions.flatMap((q) => (q.spoken ? [q.spoken.src] : [])),
].map((path) => `/audio/${path}`);

// The learner's rows, kept as the database would. Playwright answers a routed
// request even when the page is offline, so the stand-in refuses those itself.
async function database(context: BrowserContext) {
  await signedIn(context);
  const kept = new Map<string, Record<string, unknown>>();
  const state = { offline: false, rows: kept };
  await context.route(/supabase\.test.*(review_items|put_reviews)/, (route) => {
    if (state.offline) return route.abort("internetdisconnected");
    const request = route.request();
    if (!request.url().includes("put_reviews"))
      return route.fulfill({ json: [...kept.values()] });
    const sent = request.postDataJSON() as {
      p_items: { item_key: string }[];
    };
    for (const item of sent.p_items)
      kept.set(item.item_key, {
        ...item,
        source: "level",
        saved_at: null,
        saved_at_level: null,
        snapshot: null,
      });
    return route.fulfill({ json: sent.p_items.length });
  });
  return state;
}

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });
const card = (page: Page) =>
  page.getByRole("link", { name: new RegExp(subway.titleEn) });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const fits = async (page: Page) => {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
};

// The clip is heard past its first second.
async function plays(page: Page) {
  await button(page, "Play clip").click();
  await expect(page.getByText("Playing… · 1×")).toBeVisible();
  await expect(page.getByText("0:02", { exact: true })).toBeVisible();
  await button(page, "Pause clip").click();
}

// From the clip's first screen to its review: one right, one skipped, one right.
async function answer(page: Page) {
  const pick = (number: number) =>
    page
      .getByRole("group", { name: "Answer choices" })
      .getByRole("button")
      .nth(subway.questions[number - 1]?.correct ?? 0)
      .click();
  await button(page, /^Answer questions/).click();
  await pick(1);
  await fits(page);
  await button(page, "Next question").click();
  // A double tap skips one question, not two.
  await button(page, "Skip to next question").dblclick();
  await expect(page.getByText("3 / 3")).toBeVisible();
  await pick(3);
  await button(page, "See results & transcript (2 / 3)").click();
  await expect(heading(page)).toHaveText("Good listening!");
  await expect(page.getByText("Skipped · Q2")).toBeVisible();
  await expect(
    page.getByText("Added to Clips to review · due tomorrow"),
  ).toBeVisible();
  await fits(page);
}

// A missed line that is playing does not look as at rest, in the built app too.
async function marked(page: Page) {
  const line = page.getByRole("listitem").filter({ hasText: "Skipped · Q2" });
  const looks = () =>
    line.evaluate((item) => {
      const fill = (of: Element | null) =>
        of ? getComputedStyle(of).backgroundColor : "";
      return [
        getComputedStyle(item).borderColor,
        fill(item),
        fill(item.querySelector("button")),
      ].join();
    });
  const atRest = await looks();
  await line.getByRole("button").click();
  await expect.poll(looks).not.toBe(atRest);
  // Contrast themes drop the fills: the line being heard keeps its own edge.
  await page.emulateMedia({ forcedColors: "active" });
  const highlight = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.color = "Highlight";
    const { color } = getComputedStyle(probe);
    probe.remove();
    return color;
  });
  expect(
    await line.evaluate((item) => getComputedStyle(item).borderTopColor),
  ).toBe(highlight);
  await page.emulateMedia({ forcedColors: "none" });
}

async function replay(page: Page) {
  await button(page, "Replay line 1").click();
  await expect(page.getByText("Playing… · Line 1")).toBeVisible();
}

// The buttons are on the screen, and at the end of the page the last line is
// whole above them. Only the page scrolls.
async function docked(page: Page, ...names: (string | RegExp)[]) {
  await page.evaluate(() => {
    scrollTo(0, 0);
  });
  for (const name of names)
    await expect(button(page, name)).toBeInViewport({ ratio: 1 });
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
  });
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const line = page.getByRole("listitem").last();
  await expect(line).toBeInViewport({ ratio: 1 });
  const last = await line.boundingBox();
  const over = await button(page, names[0] ?? "").boundingBox();
  expect((last?.y ?? 0) + (last?.height ?? 0)).toBeLessThanOrEqual(
    over?.y ?? 0,
  );
  expect(
    await page
      .locator("body *")
      .evaluateAll((all) =>
        all
          .filter(
            (element) =>
              /auto|scroll/.test(getComputedStyle(element).overflowY) &&
              element.scrollHeight > element.clientHeight,
          )
          .map((element) => element.outerHTML.slice(0, 80)),
      ),
  ).toEqual([]);
}

// Tab and Shift+Tab through the screen: nothing comes to rest behind the
// buttons under it.
async function clear(page: Page, above: RegExp | string) {
  await page.evaluate(() => {
    scrollTo(0, 0);
    (document.activeElement as HTMLElement | null)?.blur();
  });
  const hidden: string[] = [];
  for (const key of ["Tab", "Shift+Tab"])
    for (let press = 0; press < 16; press++) {
      await page.keyboard.press(key);
      const under = await button(page, above).boundingBox();
      const found = await page.evaluate((top) => {
        const at = document.activeElement;
        if (!at || at === document.body || at.closest("[data-long]")) return "";
        return at.getBoundingClientRect().bottom > top + 0.5
          ? at.outerHTML.slice(0, 80)
          : "";
      }, under?.y ?? 0);
      if (found) hidden.push(`${key}: ${found}`);
    }
  expect(hidden).toEqual([]);
}

// A clip of long lines, at the size of a phone and of one whose browser shows
// its bars.
for (const height of [844, 664])
  test(`the buttons stay under a long transcript at 390x${String(height)}`, async ({
    page,
    context,
  }) => {
    await database(context);
    await page.setViewportSize({ width: 390, height });
    await page.goto("/listening/clip?clip=hsk3-dialogue-office");
    for (const layer of ["Show Hanzi", "Add Pinyin", "Add English"])
      await button(page, layer).click();
    await docked(page, /^Answer questions/);
    await clear(page, /^Answer questions/);
    // Behind the buttons already, and then reached.
    const reveal = button(page, "Hide transcript");
    await reveal.evaluate((element) => {
      element.blur();
      scrollBy(0, element.getBoundingClientRect().bottom - innerHeight);
    });
    await reveal.focus();
    const at = await reveal.boundingBox();
    const under = await button(page, /^Answer questions/).boundingBox();
    expect((at?.y ?? 0) + (at?.height ?? 0)).toBeLessThanOrEqual(under?.y ?? 0);
    await button(page, /^Answer questions/).click();
    for (let question = 1; question < 3; question++)
      await button(page, "Skip to next question").click();
    await page
      .getByRole("group", { name: "Answer choices" })
      .getByRole("button")
      .first()
      .click();
    await button(page, /^See results/).click();
    await button(page, "English").click();
    await docked(page, "All clips", "Listen again");
    await clear(page, "All clips");
  });

for (const width of [320, 390]) {
  test(`a clip from the hub to its review at ${String(width)} px`, async ({
    page,
    context,
  }) => {
    const { rows } = await database(context);
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    await page.getByRole("link", { name: /Listening/ }).click();
    await expect(card(page)).toContainText("Recommended");
    await fits(page);
    await card(page).click();
    await expect(heading(page)).toHaveText(subway.titleEn);
    for (const layer of ["Show Hanzi", "Add Pinyin"])
      await button(page, layer).click();
    await plays(page);
    await fits(page);
    await answer(page);
    await expect
      .poll(() => rows.get(subway.id))
      .toMatchObject({ last_rating: "again" });
    await replay(page);
    await button(page, "All clips").click();
    await expect(card(page)).toContainText("Mistake");
  });
}

test.describe("with no connection", () => {
  // The production build: only it has the service worker that keeps the clips.
  let server: PreviewServer | undefined;
  let address = "";

  test.beforeAll(async () => {
    test.setTimeout(120_000);
    const folder = await builtApp();
    server = await preview({
      logLevel: "silent",
      build: { outDir: folder },
    });
    address = server.resolvedUrls?.local[0] ?? "";
  });
  test.afterAll(async () => {
    await server?.close();
  });

  test("a clip seen on the hub is heard, answered and reviewed", async ({
    page,
    context,
  }) => {
    test.setTimeout(90_000);
    const state = await database(context);
    await page.goto(address);
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    // Opened again, so that the worker sees what the hub fetches ahead.
    await page.reload();
    await page.getByRole("link", { name: /Listening/ }).click();
    await expect(card(page)).toBeVisible();
    await expect
      .poll(
        () =>
          page.evaluate(async (paths) => {
            const kept = await Promise.all(
              paths.map((path) => caches.match(path)),
            );
            return kept.filter(Boolean).length;
          }, recordings),
        { timeout: 20_000 },
      )
      .toBe(recordings.length);

    await server?.close();
    server = undefined;
    state.offline = true;
    await context.setOffline(true);
    await page.reload();
    await card(page).click();
    await plays(page);
    await answer(page);
    await marked(page);
    await replay(page);
    await expect(page.getByText(/could not play|unavailable/i)).toHaveCount(0);
    expect(state.rows.size).toBe(0);
    await button(page, "All clips").click();
    await expect(card(page)).toContainText("Mistake");

    // What was answered is sent once there is a connection again.
    state.offline = false;
    await context.setOffline(false);
    await expect
      .poll(() => state.rows.get(subway.id), { timeout: 30_000 })
      .toMatchObject({ last_rating: "again" });
  });
});
