// The Pairs game in a real browser (docs/vocabulary.md 5.7).

import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fits } from "./fits";
import { atLevel3, signedIn } from "./learner";

const CARDS = [1, 2, 3].flatMap(
  (level) =>
    JSON.parse(
      readFileSync(`../data/content/words/hsk${String(level)}.json`, "utf8"),
    ) as { id: string; word: string; gloss: string; level: number }[],
);

const tiles = (page: Page, group: "Words" | "Meanings") =>
  page.getByRole("group", { name: group }).getByRole("button");

// The word on each tile of the left column, and the gloss on each of the right.
const read = async (page: Page) => ({
  words: await tiles(page, "Words").locator('[lang="zh-CN"]').allTextContents(),
  glosses: await tiles(page, "Meanings")
    .locator("span:not([lang]):not([class*=unseen]):not([aria-hidden])")
    .allTextContents(),
});

// Where the meaning of the word at `i` stands.
function partner(word: string, glosses: readonly string[]) {
  const at = glosses.findIndex((gloss) =>
    CARDS.some((card) => card.word === word && card.gloss === gloss),
  );
  expect(at, `a meaning for ${word}`).toBeGreaterThanOrEqual(0);
  return at;
}

// Joins every word of the board, the first of them wrongly once first.
async function board(page: Page, miss = false) {
  await expect(tiles(page, "Meanings").first()).toBeVisible();
  const { words, glosses } = await read(page);
  for (const [i, word] of words.entries()) {
    const at = partner(word, glosses);
    if (miss && i === 0) {
      const other = (at + 1) % glosses.length;
      await tiles(page, "Words").nth(i).click();
      await tiles(page, "Meanings").nth(other).click();
      await expect(tiles(page, "Words").nth(i)).toHaveAttribute(
        "data-state",
        "wrong",
      );
      await fits(page);
    }
    await tiles(page, "Words").nth(i).click();
    await tiles(page, "Meanings").nth(at).click();
    await expect(tiles(page, "Words").nth(i)).toHaveAttribute(
      "data-state",
      "right",
    );
  }
}

const press = (page: Page, name: string) =>
  // Exact: a meaning may hold the word, as "next to" holds "Next".
  page.getByRole("button", { name, exact: true }).click();

for (const width of [390, 320])
  test(`from Games to a whole round of Pairs, ${String(width)} wide`, async ({
    context,
    page,
  }) => {
    await signedIn(context);
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/vocabulary/games");
    await fits(page);
    await page.getByRole("link", { name: /^Pairs/ }).click();
    await expect(page.getByText("PAIRS · HSK 2")).toBeVisible();
    await expect(tiles(page, "Words")).toHaveCount(5);
    await fits(page);
    await board(page, true);
    // The way on is in view with every tile.
    await expect(
      page.getByRole("button", { name: "Next five" }),
    ).toBeInViewport();
    await fits(page);
    await press(page, "Next five");
    await board(page);
    await press(page, "Next");
    await expect(page.getByText("PAIRS · HSK 2 · AGAIN")).toBeVisible();
    await fits(page);
    await board(page);
    await press(page, "Next");
    await expect(page.getByRole("listitem")).toHaveCount(10);
    await fits(page);
    await press(page, "Play again");
    await expect(tiles(page, "Words")).toHaveCount(5);
  });

test("at HSK 3 the longest meanings fit at 320 px", async ({
  context,
  page,
}) => {
  await atLevel3(context);
  await page.setViewportSize({ width: 320, height: 640 });
  // Rounds until the longest meanings have been on the screen.
  for (let round = 0; round < 4; round++) {
    await page.goto("/vocabulary/games/pairs");
    await board(page);
    await fits(page);
  }
});

test("Pairs is played without a connection, with no sound", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await page.goto("/vocabulary/games/pairs");
  await expect(tiles(page, "Words")).toHaveCount(5);
  await context.setOffline(true);
  // The clips were asked for as the round began; this one is not to be had.
  await page.evaluate(() => {
    HTMLMediaElement.prototype.play = function () {
      return Promise.reject(new DOMException("none", "NotSupportedError"));
    };
  });
  await board(page);
  await expect(page.getByText("Audio unavailable offline")).toBeVisible();
  await expect(page.getByRole("button", { name: "Next five" })).toBeVisible();
});

// Of the longest meanings, none sharing a character: the first five make a
// board that is taller than a low screen, however tight its tiles.
const LONGEST = "受 分 地 了 离 认识 子 哪里 一下 半".split(" ");

// A round that is these ten, the first five on the first board: those five
// were missed, the other five answered right today, and every other word is
// mastered. With one number for every draw the heaviest come first.
async function only(context: BrowserContext, words: readonly string[]) {
  await context.addInitScript(() => {
    Math.random = () => 0.5;
  });
  const now = new Date();
  const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((n) => String(n).padStart(2, "0"))
    .join("-");
  const rows = CARDS.filter(
    ({ word }) => !words.slice(0, 5).includes(word),
  ).map(({ id, word, level }) => ({
    kind: "word",
    item_key: id,
    level,
    source: "level",
    saved_at: null,
    saved_at_level: null,
    snapshot: null,
    started_at: "2026-03-02T00:00:00+00:00",
    reps: 1,
    interval_days: words.includes(word) ? 4 : 30,
    ease: 2.5,
    lapses: 0,
    last_rating: null,
    last_reviewed_at: null,
    due_at: "2126-03-02T00:00:00+00:00",
    right_dates: words.includes(word) ? [today] : [],
  }));
  await context.route("https://supabase.test/**/review_items*", (route) => {
    const from = Number(
      new URL(route.request().url()).searchParams.get("offset") ?? 0,
    );
    return route.fulfill({ json: rows.slice(from, from + 1000) });
  });
}

// What the device keeps: these words were missed in this game.
async function missed(page: Page, words: readonly string[]) {
  const history = Object.fromEntries(
    CARDS.filter(({ word }) => words.includes(word)).map(({ id }) => [
      id,
      { missed: true },
    ]),
  );
  await page.evaluate(
    async (memory) => {
      const done = <T>(request: IDBRequest<T>) =>
        new Promise<T>((resolve, reject) => {
          request.onsuccess = () => {
            resolve(request.result);
          };
          request.onerror = () => {
            reject(new Error("not done"));
          };
        });
      for (const { name = "" } of await indexedDB.databases()) {
        if (!name.startsWith("learner:")) continue;
        const database = await done(indexedDB.open(name));
        const profile = database
          .transaction("profile", "readwrite")
          .objectStore("profile");
        await done(profile.put(memory, "games"));
        database.close();
      }
    },
    { pairs: { levels: {}, seen: history } },
  );
}

test("on a low screen the way on is in view without a scroll", async ({
  context,
  page,
}) => {
  await atLevel3(context);
  await only(context, LONGEST);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/vocabulary/games");
  await expect(page.getByRole("link", { name: /^Pairs/ })).toBeVisible();
  await missed(page, LONGEST.slice(0, 5));
  await page.goto("/vocabulary/games/pairs");
  await board(page);
  expect((await read(page)).words.sort()).toEqual(LONGEST.slice(0, 5).sort());
  // The case the rule is for: the page does not fit.
  expect(
    await page.evaluate(() => document.documentElement.scrollHeight),
  ).toBeGreaterThan(568);
  await page.evaluate(() => {
    scrollTo(0, 0);
  });
  await expect(page.getByRole("button", { name: "Next five" })).toBeInViewport({
    ratio: 1,
  });
  await fits(page);
});
