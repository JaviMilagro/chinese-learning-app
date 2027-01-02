// Vocabulary in a real browser. The database is answered here, at the address
// playwright.config.ts gives the app: no real project is touched.

import { boxes } from "./boxes";
import {
  expect,
  test as base,
  type Locator,
  type Page,
} from "@playwright/test";
import { readFileSync } from "node:fs";

const DATABASE = "https://supabase.test";

// A request to any other outside address fails the test.
const test = base.extend<{ outside: string[] }>({
  outside: [
    async ({ page }, use) => {
      const outside: string[] = [];
      await page.route(
        (url) => url.hostname !== "localhost",
        async (route) => {
          outside.push(route.request().url());
          await route.abort();
        },
      );
      // Home asks the server, which is a stand-in's address too, what is open.
      await page.route("https://api.test/health", (route) =>
        route.fulfill({
          json: { ok: true, open: [] },
          headers: { "access-control-allow-origin": "*" },
        }),
      );
      await use(outside);
      expect(outside).toEqual([]);
    },
    { auto: true },
  ],
});

const encode = (value: object) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");

// A learner signed in and onboarded at `level`, with nothing studied yet.
async function signedIn(page: Page, level: number, rows: object[] = []) {
  const profile = {
    display_name: "Ana",
    hsk_level: level,
    highest_unlocked_level: 3,
    onboarded: true,
  };
  const user = "00000000-0000-4000-8000-000000000001";
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const session = {
    access_token: `${encode({ alg: "HS256" })}.${encode({ sub: user, exp: expires })}.c2ln`,
    refresh_token: "refresh",
    expires_at: expires,
    expires_in: 3600,
    token_type: "bearer",
    user: { id: user, aud: "authenticated" },
  };
  await page.addInitScript((kept) => {
    localStorage.setItem("chinese-learning-app.auth", kept);
  }, JSON.stringify(session));
  // What the database was told. Playwright answers a routed request even
  // when the page is offline, so the stand-in refuses those itself.
  const database = {
    offline: false,
    levels: [] as number[],
    words: [] as string[],
  };
  await page.route(`${DATABASE}/**`, async (route) => {
    if (database.offline) {
      await route.abort("internetdisconnected");
      return;
    }
    const request = route.request();
    const { pathname } = new URL(request.url());
    if (pathname.endsWith("/rpc/set_level")) {
      profile.hsk_level = (
        request.postDataJSON() as { p_level: number }
      ).p_level;
      database.levels.push(profile.hsk_level);
      await route.fulfill({ status: 204 });
    } else if (pathname.endsWith("/rpc/put_reviews")) {
      const sent = request.postDataJSON() as {
        p_items: { item_key: string }[];
      };
      database.words.push(...sent.p_items.map((item) => item.item_key));
      await route.fulfill({ json: sent.p_items.length });
    } else
      await route.fulfill({
        json: pathname.endsWith("/profiles")
          ? [profile]
          : pathname.endsWith("/review_items")
            ? rows
            : [],
      });
  });
  return database;
}

const fits = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  );

// The first list of 995 words can pass 5 s on a busy machine.
const listed = (page: Page) =>
  expect(page.getByText("995 words")).toBeVisible({ timeout: 15_000 });

for (const width of [320, 390, 1280]) {
  test(`browse fits ${String(width)} px and finds a word`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(page, 3);
    await page.goto("/vocabulary?tab=browse");
    await listed(page);
    expect(await fits(page)).toBe(true);
    // Key by key: the box must keep every letter.
    await page.getByRole("searchbox").pressSequentially("lvyou");
    await expect(page.getByRole("searchbox")).toHaveValue("lvyou");
    await expect(page.getByText("旅游", { exact: true })).toBeVisible();
    expect(await fits(page)).toBe(true);
  });
}

test("a word's clip is fetched and played", async ({ page }) => {
  await signedIn(page, 1);
  await page.goto("/vocabulary?tab=browse&q=pengyou");
  const clip = page.waitForResponse(/\/audio\//);
  const button = page.getByRole("button", { name: "Play 朋友 péngyou" });
  await button.click();
  expect((await clip).ok()).toBe(true);
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await expect(button).not.toHaveAccessibleName(/could not play/);
});

test("the level and the filters work by keyboard", async ({ page }) => {
  await signedIn(page, 1);
  await page.goto("/vocabulary?tab=browse");
  await page.getByRole("button", { name: "Workplace" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("9 words")).toBeVisible();
  await page.getByRole("button", { name: "HSK level: HSK 1" }).focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByText("497 words")).toBeVisible();
});

test("the list still works without a connection", async ({ page, context }) => {
  const database = await signedIn(page, 2);
  await page.goto("/vocabulary?tab=browse");
  await expect(page.getByText("497 words")).toBeVisible();
  database.offline = true;
  await context.setOffline(true);
  await page.getByRole("searchbox").fill("pengyou");
  await expect(page.getByText("朋友", { exact: true })).toBeVisible();
  // A level picked offline shows at once and is sent later.
  await page.getByRole("searchbox").fill("");
  await page.getByRole("button", { name: "HSK level: HSK 2" }).click();
  await page.getByRole("button", { name: "HSK 1", exact: true }).click();
  await expect(page.getByText("300 words")).toBeVisible();
  expect(database.levels).toEqual([]);
  database.offline = false;
  await context.setOffline(false);
  await expect.poll(() => database.levels).toEqual([1]);
});

test("a word is met from the list and added by keyboard", async ({ page }) => {
  const database = await signedIn(page, 3);
  await page.goto("/vocabulary?tab=browse");
  await listed(page);
  const row = page.getByRole("button", { name: /^茶/ });
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("茶");
  expect(await fits(page)).toBe(true);
  await page.goBack();
  // Back where the list was left. It comes back whole, which takes as long as
  // the first time.
  await listed(page);
  await expect(row).toBeInViewport({ timeout: 15_000 });
  await row.click();
  await page.getByRole("button", { name: /Add & finish/ }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Well done!",
  );
  await expect.poll(() => database.words).toEqual(["茶|chá"]);
});

for (const width of [320, 390, 1280]) {
  test(`today at ${String(width)} px: five new words`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    const database = await signedIn(page, 2);
    await page.goto("/vocabulary");
    const start = page.getByRole("button", {
      name: "Start your first 5 words",
    });
    await expect(start).toBeInViewport();
    expect(await fits(page)).toBe(true);
    await start.click();
    for (let i = 0; i < 5; i++) {
      await page
        .getByRole("button", { name: /Add (to review|& finish)/ })
        .click();
      expect(await fits(page)).toBe(true);
    }
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Well done!",
    );
    await expect.poll(() => database.words.length).toBe(5);
  });
}

test("a chosen topic is in view, and shows in forced colours", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await signedIn(page, 3);
  await page.goto("/vocabulary?tab=browse&topic=Culture+%26+Traditions");
  const chosen = page.getByRole("button", { name: "Culture & Traditions" });
  await expect(chosen).toBeInViewport({ ratio: 1 });
  const fill = (name: string) =>
    page
      .getByRole("button", { name })
      .evaluate((chip) => getComputedStyle(chip).backgroundColor);
  expect(await fill("Culture & Traditions")).not.toBe(await fill("All topics"));
});

for (const width of [320, 390]) {
  test(`back from a card at ${String(width)} px: the same place`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(page, 3);
    await page.goto("/vocabulary?tab=browse");
    await listed(page);
    const row = page.getByRole("listitem").nth(200);
    const top = async () => Math.round((await row.boundingBox())?.y ?? -9999);
    // By the wheel, so that the rows on the way are drawn, not guessed.
    for (let turn = 0; turn < 80 && (await top()) > 500; turn++) {
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(300);
    const left = await top();
    await row.getByRole("button").first().click();
    await expect(page.getByText("WORD CARD")).toBeVisible();
    await page.goBack();
    // The list comes back whole, which takes as long as the first time.
    await expect
      .poll(async () => Math.abs((await top()) - left), { timeout: 15_000 })
      .toBeLessThan(2);
  });
}

test("the second tap of a double tap leaves the summary up", async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await signedIn(page, 3);
  await page.goto("/vocabulary/learn?word=%E8%8C%B6%7Cch%C3%A1");
  await page.getByRole("button", { name: /Add & finish/ }).click();
  const heading = page.getByRole("heading", { level: 1 });
  await expect(heading).toHaveText("Well done!");
  // The click that comes second lands on whatever took the first one's place.
  await page
    .getByRole("button", { name: "Back to Vocabulary" })
    .last()
    .dispatchEvent("click", { detail: 2 });
  await page.waitForTimeout(300);
  await expect(heading).toHaveText("Well done!");
});

// Every text at twice its size, as a phone's text setting does.
function doubleText() {
  const sizes = Array.from(
    document.querySelectorAll<HTMLElement>("body *"),
    (element) =>
      [element, parseFloat(getComputedStyle(element).fontSize)] as const,
  );
  for (const [element, size] of sizes)
    element.style.fontSize = `${String(size * 2)}px`;
}

test("the card at 320 px with doubled text: the buttons stack", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await signedIn(page, 3);
  await page.goto("/vocabulary/learn?word=%E8%8C%B6%7Cch%C3%A1");
  const known = page.getByRole("button", { name: /Already know/ });
  const add = page.getByRole("button", { name: /Add & finish/ });
  await expect(add).toBeVisible();
  await page.evaluate(doubleText);
  const [first, second] = await boxes(known, add);
  expect(second?.y).toBeGreaterThan((first?.y ?? 0) + (first?.height ?? 0));
  expect(await fits(page)).toBe(true);
});

// docs/code-standards.md: a finger needs 44 px.
test("the chips are tall enough to touch", async ({ page }) => {
  await signedIn(page, 2);
  await page.goto("/vocabulary?tab=browse");
  const chip = page.getByRole("button", { name: "All topics" });
  expect((await chip.boundingBox())?.height).toBeGreaterThanOrEqual(44);
});

// docs/vocabulary.md 9.6.
for (const [word, size] of [
  ["朋友|péngyou", "48px"],
  ["为什么|wèi shénme", "42px"],
  ["不好意思|bù hǎoyìsi", "34px"],
] as const) {
  test(`${word} is shown at ${size}`, async ({ page }) => {
    await signedIn(page, 3);
    await page.goto(`/vocabulary/learn?word=${encodeURIComponent(word)}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
      "font-size",
      size,
    );
  });
}

// A card opened from far down the list shows its header.
test("a card opens at its top", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 568 });
  await signedIn(page, 3);
  await page.goto("/vocabulary?tab=browse");
  const row = page.getByRole("button", { name: /^茶/ });
  await row.scrollIntoViewIfNeeded();
  await row.click();
  await expect(page.getByText("WORD CARD")).toBeInViewport({ ratio: 1 });
});

test("back from a card opened by its address is not undone", async ({
  page,
}) => {
  await signedIn(page, 1);
  await page.goto("/");
  await page.goto("/vocabulary/learn?word=%E8%8C%B6%7Cch%C3%A1");
  await page.getByRole("button", { name: "Back to Vocabulary" }).click();
  await expect(page.getByRole("tablist")).toBeVisible();
  await page.goBack();
  await expect(page).not.toHaveURL(/learn/);
});

const savedRow = (
  item_key: string,
  level: number,
  snapshot: object | null = null,
) => ({
  kind: "word",
  item_key,
  level,
  source: "saved_from_talk",
  saved_at: "2026-03-01T00:00:00+00:00",
  saved_at_level: 1,
  snapshot,
  started_at: null,
  reps: 0,
  interval_days: 0,
  ease: 2.5,
  lapses: 0,
  last_rating: null,
  last_reviewed_at: null,
  due_at: null,
});

// docs/vocabulary.md 5.1.
for (const width of [320, 390, 1280]) {
  test(`saved at ${String(width)} px: the list and its deck`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const database = await signedIn(page, 1, [
      savedRow("地图|dìtú", 3),
      savedRow("辣|là", 4, { word: "辣", pinyin: "là", meanings: ["spicy"] }),
    ]);
    await page.goto("/vocabulary");
    await page.getByRole("tab", { name: "Today" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("spicy")).toBeVisible();
    expect(await fits(page)).toBe(true);
    await page.getByRole("button", { name: "Learn 1 saved word" }).click();
    await page.getByRole("button", { name: /Add & finish/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Well done!",
    );
    await expect.poll(() => database.words).toEqual(["地图|dìtú"]);
  });
}

// Where a button's row stands: stuck to the screen, or at the end of the page.
const docked = (page: Page, name: string | RegExp) =>
  page
    .getByRole("button", { name })
    .evaluate(
      (button) => getComputedStyle(button.parentElement as Element).position,
    );

// The section's page clips its decoration without scrolling, on every screen.
for (const [width, height] of [
  [320, 720],
  [844, 390],
] as const) {
  test(`nothing scrolls sideways at ${String(width)} x ${String(height)}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await signedIn(page, 1, dueRows(5));
    const check = async (shown: Locator) => {
      await expect(shown.first()).toBeVisible();
      expect(await fits(page), page.url()).toBe(true);
    };
    const button = (name: string | RegExp) =>
      page.getByRole("button", { name });
    await page.goto("/");
    await check(page.getByRole("heading"));
    for (const tab of ["today", "saved", "browse"]) {
      await page.goto(`/vocabulary?tab=${tab}`);
      await check(page.getByRole("tabpanel").locator("> *"));
    }
    await page.goto("/vocabulary/learn");
    await check(button(/^Already know/));
    await page.goto(`/vocabulary/learn?word=${encodeURIComponent("茶|chá")}`);
    await check(page.getByRole("heading", { name: "茶" }));
    await button("Back to Vocabulary").click();

    await page.goto("/vocabulary/quiz");
    const options = page
      .getByRole("group", { name: "Answer choices" })
      .getByRole("button");
    await check(options);
    while (await options.first().isVisible()) {
      await options.first().click();
      await check(button(/^(Next|See results)/));
      await button(/^(Next|See results)/).click();
    }
    await check(button("Play again"));
    // It takes its look from another file, and must win over that file's.
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS(
      "text-align",
      "left",
    );

    await page.goto("/vocabulary/review");
    for (let i = 0; i < 5; i++) {
      await check(button("Show answer"));
      await button("Show answer").click();
      await check(button(/^Good /));
      await button(/^Good /).click();
    }
    await check(page.getByRole("heading", { name: "Well done!" }));
  });
}

// The browser's own text size, as its settings change it.
async function textSize(page: Page, pixels: number) {
  const browser = await page.context().newCDPSession(page);
  await browser.send("Page.enable");
  await browser.send("Page.setFontSizes", { fontSizes: { standard: pixels } });
}

test("saved: the deck's button stays in view over a long list", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const words = JSON.parse(
    readFileSync("../data/content/words/hsk1.json", "utf8"),
  ) as { id: string }[];
  await signedIn(
    page,
    1,
    words.slice(0, 20).map((word) => savedRow(word.id, 1)),
  );
  await page.goto("/vocabulary?tab=saved");
  const learn = page.getByRole("button", { name: "Learn 20 saved words" });
  await expect(learn).toBeInViewport({ ratio: 1 });
  // No row reached by keyboard is under it.
  await page.getByRole("button", { name: /^All/ }).focus();
  const rows = page.getByRole("tabpanel").getByRole("listitem");
  let covered = 0;
  for (let tabs = 0; tabs < 45; tabs++) {
    await page.keyboard.press("Tab");
    covered += await page.evaluate(() => {
      const focused = document.activeElement;
      if (!focused?.closest("li")) return 0;
      const button = [...document.querySelectorAll("button")].find((b) =>
        b.textContent.startsWith("Learn "),
      );
      const top = button?.getBoundingClientRect().top ?? 0;
      return focused.getBoundingClientRect().bottom > top ? 1 : 0;
    });
  }
  expect(covered).toBe(0);
  // At the end of the list the last row ends above it, also when larger text
  // has made it taller.
  const overlap = async () => {
    await page.evaluate(() => {
      scrollTo(0, document.documentElement.scrollHeight);
    });
    await expect(rows.last()).toBeInViewport({ ratio: 1 });
    await expect(learn).toBeInViewport({ ratio: 1 });
    const row = await rows.last().boundingBox();
    const button = await learn.boundingBox();
    return (row?.y ?? 0) + (row?.height ?? 0) - (button?.y ?? 0);
  };
  await expect.poll(overlap).toBeLessThanOrEqual(0);
  // Every text twice its size, as a phone's larger text does it.
  await page.evaluate(() => {
    const all = [...document.querySelectorAll<HTMLElement>("body *")];
    const sizes = all.map((e) => parseFloat(getComputedStyle(e).fontSize));
    all.forEach((e, i) => {
      e.style.fontSize = `${String((sizes[i] ?? 16) * 2)}px`;
    });
  });
  await expect.poll(overlap).toBeLessThanOrEqual(0);
});

test("saved: a row used to come back is forgotten", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 568 });
  const words = JSON.parse(
    readFileSync("../data/content/words/hsk1.json", "utf8"),
  ) as { id: string }[];
  await signedIn(
    page,
    1,
    words.slice(0, 20).map((word) => savedRow(word.id, 1)),
  );
  await page.goto("/vocabulary?tab=saved");
  const row = page.getByRole("tabpanel").getByRole("listitem").nth(12);
  await row.scrollIntoViewIfNeeded();
  await row.getByRole("button").first().click();
  await page.getByRole("button", { name: "Back to Vocabulary" }).click();
  await expect(row).toBeInViewport();
  // Past the frames it settles in.
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    scrollTo(0, 0);
  });
  await page.getByRole("button", { name: /^Learn 20 saved/ }).click();
  await page.getByRole("button", { name: "Back to Vocabulary" }).click();
  await expect(page.getByRole("tab", { name: "Saved 20" })).toBeInViewport();
});

// docs/vocabulary.md 5.5 and 5.6, with no connection once it has started.
for (const width of [320, 390, 1280]) {
  test(`quiz at ${String(width)} px: a round by keyboard, offline`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const words = JSON.parse(
      readFileSync("../data/content/words/hsk1.json", "utf8"),
    ) as { id: string }[];
    const database = await signedIn(
      page,
      1,
      words.slice(0, 5).map((word) => ({
        ...savedRow(word.id, 1),
        started_at: "2026-03-02T00:00:00+00:00",
      })),
    );
    await page.goto("/vocabulary");
    await page.getByRole("link", { name: /Word quiz · 10 words/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("HSK 1 WORD QUIZ")).toBeVisible();
    database.offline = true;
    await context.setOffline(true);
    const options = page.getByRole("group", { name: "Answer choices" });
    for (let i = 1; i <= 10; i++) {
      await expect(page.getByText(`${String(i)} / 10`)).toBeVisible();
      await options.getByRole("button").first().focus();
      await page.keyboard.press("Enter");
      expect(await fits(page)).toBe(true);
      await page
        .getByRole("button", { name: /^(Next|See results)/ })
        .press("Enter");
    }
    await expect(
      page.getByRole("button", { name: "Play again" }),
    ).toBeVisible();
    expect(await fits(page)).toBe(true);
  });
}

test("back, forward and back again return to the row left from", async ({
  page,
}) => {
  await signedIn(page, 3);
  await page.goto("/vocabulary?tab=browse");
  await listed(page);
  const row = page.getByRole("listitem").nth(60);
  await row.scrollIntoViewIfNeeded();
  await row.getByRole("button").first().click();
  await page.goBack();
  await expect(row).toBeInViewport({ timeout: 15_000 });
  // Past the frames it settles in.
  await page.waitForTimeout(500);
  await page.goForward();
  await expect(page.getByText("WORD CARD")).toBeVisible();
  await page.goBack();
  await expect(row).toBeInViewport({ timeout: 15_000 });
});

test("quiz: a double tap on Next answers nothing", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const words = JSON.parse(
    readFileSync("../data/content/words/hsk1.json", "utf8"),
  ) as { id: string }[];
  await signedIn(
    page,
    1,
    words.slice(0, 5).map((word) => ({
      ...savedRow(word.id, 1),
      started_at: "2026-03-02T00:00:00+00:00",
    })),
  );
  await page.goto("/vocabulary/quiz");
  const options = page.getByRole("group", { name: "Answer choices" });
  for (let i = 1; i < 10; i++) {
    await options.getByRole("button").first().click();
    await page.getByRole("button", { name: "Next", exact: true }).dblclick();
    await expect(page.getByText(`${String(i + 1)} / 10`)).toBeVisible();
    await expect(options.getByRole("button", { pressed: true })).toHaveCount(0);
  }
});

const hsk1Words = () =>
  JSON.parse(readFileSync("../data/content/words/hsk1.json", "utf8")) as {
    id: string;
    word: string;
    gloss: string;
  }[];

// The first words of HSK 1, due long ago.
function dueRows(count: number) {
  return hsk1Words()
    .slice(0, count)
    .map(({ id }) => ({
      ...savedRow(id, 1),
      started_at: "2026-03-02T00:00:00+00:00",
      reps: 1,
      interval_days: 3,
      due_at: "2026-03-05T00:00:00+00:00",
    }));
}

// docs/vocabulary.md 5.3 and 5.4, with no connection once it has started.
for (const width of [320, 390, 1280]) {
  test(`review at ${String(width)} px: by keyboard, offline`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    const database = await signedIn(page, 1, dueRows(3));
    await page.goto("/vocabulary");
    await page.getByRole("button", { name: "Start review" }).press("Enter");
    await expect(page.getByText("1 / 3")).toBeVisible();
    database.offline = true;
    await context.setOffline(true);
    await page.getByRole("button", { name: "Show answer" }).press("Enter");
    expect(await fits(page)).toBe(true);
    await page.getByRole("button", { name: /^Good / }).press("Enter");
    await expect(page.getByText("2 / 3")).toBeVisible();
    await page.getByRole("button", { name: "Show answer" }).press("Enter");
    await page.getByRole("button", { name: /^Easy / }).press("Enter");
    await page
      .getByRole("button", { name: "End session & view summary" })
      .press("Enter");
    await expect(
      page.getByRole("heading", { name: "Well done!" }),
    ).toBeFocused();
    await expect(page.getByText("2 HSK 1 words reviewed")).toBeVisible();
    expect(await fits(page)).toBe(true);
  });
}

test("review: a double tap rates and answers one card only", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signedIn(page, 1, dueRows(5));
  await page.goto("/vocabulary/review");
  for (let i = 1; i < 4; i++) {
    await page.getByRole("button", { name: "Show answer" }).click();
    await page.getByRole("button", { name: /^Good / }).dblclick();
    await expect(page.getByText(`${String(i + 1)} / 5`)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Show answer" }),
    ).toBeVisible();
  }
});

// docs/vocabulary.md 5.1: with nothing due, for a new learner and a returning
// one, the button to learn is as wide as its card.
for (const [who, rows, name] of [
  ["new", [], "Start your first 5 words"],
  [
    "returning",
    [
      {
        ...savedRow("的|de", 1),
        source: "level",
        saved_at: null,
        saved_at_level: null,
        started_at: "2026-03-02T00:00:00+00:00",
        reps: 1,
        interval_days: 3,
        due_at: "2030-01-01T00:00:00+00:00",
      },
    ],
    "Learn 5 new words",
  ],
] as const) {
  test(`today: a ${who} learner's button is full width`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await signedIn(page, 1, [...rows]);
    await page.goto("/vocabulary");
    const button = page.getByRole("button", { name });
    await expect(button).toBeVisible();
    const short = await button.evaluate((element) => {
      const card = element.closest("section") as HTMLElement;
      const style = getComputedStyle(card);
      const room =
        card.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      return room - element.getBoundingClientRect().width;
    });
    expect(Math.abs(short)).toBeLessThan(1);
  });
}

// The colours of an element, and those the system gives for `keywords`.
const colours = (element: Element, [fill = "", ink = ""]: string[]) => {
  const probe = document.body.appendChild(document.createElement("span"));
  probe.style.forcedColorAdjust = "none";
  probe.style.backgroundColor = fill;
  probe.style.color = ink;
  const read = (of: Element) => [
    getComputedStyle(of).backgroundColor,
    getComputedStyle(of).color,
  ];
  const found = { shown: read(element), system: read(probe) };
  probe.remove();
  return found;
};

// docs/code-standards.md 4.12: in a Windows contrast theme the colours are the
// system's, on a pressed button too.
for (const scheme of ["light", "dark"] as const) {
  test(`forced colours, ${scheme}: the chosen chip, the pinyin hint and the quiz`, async ({
    page,
  }) => {
    await page.emulateMedia({ forcedColors: "active", colorScheme: scheme });
    await signedIn(page, 1, dueRows(5));
    await page.goto("/vocabulary?tab=browse");
    const chip = await page
      .getByRole("button", { name: "All topics" })
      .evaluate(colours, ["Highlight", "HighlightText"]);
    expect(chip.shown).toEqual(chip.system);

    await page.goto("/vocabulary/review");
    await page.getByRole("button", { name: "Pinyin hint" }).click();
    const hint = page.getByRole("button", { name: "Hide pinyin" });
    // Away from the pointer, which has a look of its own.
    await page.mouse.move(0, 0);
    const read = await hint.evaluate(colours, ["ButtonFace", "ButtonText"]);
    expect(read.shown).toEqual(read.system);

    await page.goto("/vocabulary/quiz");
    for (const name of ["Chinese to English", /^Pinyin/]) {
      const pressed = page.getByRole("button", { name, pressed: true });
      const shown = await pressed.evaluate(colours, [
        "Highlight",
        "HighlightText",
      ]);
      expect(shown.shown).toEqual(shown.system);
    }
  });
}

// docs/vocabulary.md 5.3 and 9.6: the sizes on the review card.
test("review: long words are smaller, front and back", async ({ page }) => {
  const words = [
    ["着|zhe", "64px", "44px"],
    ["自己|zìjǐ", "64px", "44px"],
    ["为什么|wèi shénme", "42px", "42px"],
    ["不好意思|bù hǎoyìsi", "34px", "34px"],
  ] as const;
  await signedIn(
    page,
    2,
    words.map(([id], i) => ({
      ...savedRow(id, 2),
      started_at: "2026-03-02T00:00:00+00:00",
      reps: 1,
      interval_days: i + 1,
      due_at: "2026-03-05T00:00:00+00:00",
    })),
  );
  await page.goto("/vocabulary/review");
  const heading = page.getByRole("heading", { level: 1 });
  for (const [id, front, back] of words) {
    await expect(heading).toHaveText(id.split("|")[0] ?? "");
    await expect(heading).toHaveCSS("font-size", front);
    await page.getByRole("button", { name: "Show answer" }).click();
    await expect(heading).toHaveCSS("font-size", back);
    await page.getByRole("button", { name: /^Good / }).click();
  }
});

// docs/vocabulary.md 9.6: at a width where the rows alone would take one each.
test("a four-character word's characters stand two by two", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await signedIn(page, 3);
  await page.goto(
    `/vocabulary/learn?word=${encodeURIComponent("不好意思|bù hǎoyìsi")}`,
  );
  await page.getByRole("button", { name: /Character meanings/ }).click();
  const tops = await page
    .getByRole("listitem")
    .evaluateAll((parts) =>
      parts.map((part) => Math.round(part.getBoundingClientRect().top)),
    );
  expect(tops).toHaveLength(4);
  expect(new Set(tops).size).toBe(2);
  expect(tops[0]).toBe(tops[1]);
});

// The gap between an element and the foot of the screen.
async function toFoot(element: Locator) {
  const box = await element.boundingBox();
  const height = element.page().viewportSize()?.height ?? 0;
  return height - (box?.y ?? 0) - (box?.height ?? 0);
}

// On a phone what is pressed to go on stands within a thumb's reach.
test("review and quiz: the buttons stand at the foot", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signedIn(page, 1, dueRows(5));
  const below = (name: string | RegExp) =>
    toFoot(page.getByRole("button", { name }));
  await page.goto("/vocabulary/review");
  await page.getByRole("button", { name: "Show answer" }).click();
  await expect(page.getByRole("button", { name: /^Good / })).toBeVisible();
  expect(await below("End session & view summary")).toBeLessThan(40);

  await page.goto("/vocabulary/quiz");
  await page
    .getByRole("group", { name: "Answer choices" })
    .getByRole("button")
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Next", exact: true }),
  ).toBeVisible();
  expect(await below(/^Next$/)).toBeLessThan(40);
});

test("a long English word on a card is not broken", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await signedIn(page, 2);
  const id = encodeURIComponent("不好意思|bù hǎoyìsi");
  await page.goto(`/vocabulary/learn?word=${id}`);
  await expect(
    page.getByRole("button", { name: /Already know/ }),
  ).toBeVisible();
  await page.evaluate(doubleText);
  const meaning = page.getByText("to feel embarrassed");
  const read = await meaning.evaluate((element, word) => {
    const node = element.firstChild;
    if (!node) return 0;
    const range = document.createRange();
    const at = element.textContent.indexOf(word);
    range.setStart(node, at);
    range.setEnd(node, at + word.length);
    return range.getClientRects().length;
  }, "embarrassed");
  expect(read).toBe(1);
});

test("today: the button's arrow is never alone on a line", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await signedIn(page, 1);
  await page.goto("/vocabulary");
  const button = page.getByRole("button", { name: "Start your first 5 words" });
  await expect(button).toBeVisible();
  // At every width down to where "words" takes a line to itself.
  for (let width = 260; width >= 120; width -= 4) {
    const apart = await button.evaluate((element, px) => {
      element.style.width = `${String(px)}px`;
      const arrow = element.querySelector("svg")?.getBoundingClientRect();
      const walk = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      let last: DOMRect | undefined;
      for (let node = walk.nextNode(); node; node = walk.nextNode()) {
        const at = node.textContent?.indexOf("words") ?? -1;
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + 5);
        last = range.getBoundingClientRect();
      }
      return (arrow?.top ?? 0) >= (last?.bottom ?? 0);
    }, width);
    expect(apart, `at ${String(width)} px`).toBe(false);
  }
});

// docs/vocabulary.md 5.5 and 9.6.
test("quiz: a word of one or two characters is 52 px", async ({ page }) => {
  // One number for every draw: the words asked are the first of the list,
  // which are of one or two characters.
  await page.addInitScript(() => {
    Math.random = () => 0.5;
  });
  await signedIn(page, 1, dueRows(5));
  await page.goto("/vocabulary/quiz");
  const word = page.getByRole("heading", { level: 1 });
  await expect(word).toHaveAttribute("data-length", /^[12]$/);
  await expect(word).toHaveCSS("font-size", "52px");
});

test("saved: the button is at the foot of a phone under a short list", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const [word] = JSON.parse(
    readFileSync("../data/content/words/hsk1.json", "utf8"),
  ) as { id: string }[];
  await signedIn(page, 1, [savedRow(word?.id ?? "", 1)]);
  await page.goto("/vocabulary?tab=saved");
  const learn = page.getByRole("button", { name: "Learn 1 saved word" });
  await expect(learn).toBeVisible();
  const below = await toFoot(learn);
  expect(below).toBeGreaterThanOrEqual(0);
  expect(below).toBeLessThan(40);
});

test("today: the word list is at the foot of a phone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signedIn(page, 1);
  await page.goto("/vocabulary");
  const list = page.locator("section", {
    has: page.getByRole("heading", { name: "HSK 1 words" }),
  });
  expect(await toFoot(list)).toBeLessThan(40);
});

for (const width of [320, 390]) {
  test(`the summary's tick is beside its heading at ${String(width)} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(page, 1, dueRows(1));
    await page.goto("/vocabulary/review");
    await page.getByRole("button", { name: "Show answer" }).click();
    await page.getByRole("button", { name: /^Good / }).click();
    const heading = page.getByRole("heading", { name: "Well done!" });
    const tick = heading.locator("xpath=../preceding-sibling::span");
    const [mark, title] = [
      await tick.boundingBox(),
      await heading.boundingBox(),
    ];
    expect(title?.x).toBeGreaterThan((mark?.x ?? 0) + (mark?.width ?? 0));
  });
}

// docs/vocabulary.md 5.4 and 5.6: the buttons under a long list.
// A summary, after a rating of every word due.
async function summary(page: Page, words = 12) {
  await signedIn(page, 1, dueRows(words));
  await page.goto("/vocabulary/review");
  for (let i = 0; i < words; i++) {
    await page.getByRole("button", { name: "Show answer" }).click();
    await page.getByRole("button", { name: /^Good / }).click();
  }
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Well done!",
  );
}

// The fill behind the row, drawn only while it is stuck over the list.
// Whether the fill behind the buttons is painted.
const backdrop = (page: Page, name: string | RegExp) =>
  page
    .getByRole("button", { name })
    .last()
    .evaluate((button) => {
      const fill = getComputedStyle(
        button.parentElement as Element,
        "::before",
      );
      return (
        fill.content === '""' &&
        fill.display !== "none" &&
        fill.backgroundImage.startsWith("linear-gradient")
      );
    });

test("summary: the buttons stay in view over a long list", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await summary(page);
  const back = page.getByRole("button", { name: "Back to Vocabulary" }).last();
  await expect(back).toBeInViewport({ ratio: 1 });
  await expect.poll(() => backdrop(page, /^Learn/)).toBe(true);
  // At the end of the page the last row is clear of them, with nothing behind.
  await page.evaluate(() => {
    scrollTo(0, document.documentElement.scrollHeight);
  });
  const row = await page.getByRole("listitem").last().boundingBox();
  const button = await back.boundingBox();
  expect((row?.y ?? 0) + (row?.height ?? 0)).toBeLessThanOrEqual(
    button?.y ?? 0,
  );
  await expect.poll(() => backdrop(page, /^Learn/)).toBe(false);
});

test("summary: Tab to a button in view moves nothing", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await summary(page);
  await page.evaluate(() => {
    scrollTo(0, 0);
  });
  await page.getByRole("button", { name: "Rating breakdown" }).focus();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Back to Vocabulary" }).last(),
  ).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
});

test("summary: on a wide window the fill fades out at its sides", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 844 });
  await summary(page);
  const button = page.getByRole("button", { name: /^Learn/ }).last();
  expect(
    await button.evaluate(
      (b) => getComputedStyle(b.parentElement as Element, "::before").maskImage,
    ),
  ).toContain("to right");
});

// Every iPhone: no scroll-state, so the fill goes by the length of the list.
for (const [words, painted] of [
  [1, false],
  [9, true],
] as const) {
  test(`without scroll-state, ${String(words)} words: the fill`, async ({
    page,
  }) => {
    let switched = 0;
    await page.route("**/*.css", async (route) => {
      const response = await route.fetch();
      const css = await response.text();
      switched += css.split("scroll-state").length - 1;
      await route.fulfill({
        response,
        body: css.replaceAll("scroll-state", "scroll-off"),
      });
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await summary(page, words);
    expect(switched).toBeGreaterThan(0);
    await expect.poll(() => backdrop(page, /^Back to/)).toBe(painted);
  });
}

test("summary: only the screen's height changes, and back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await summary(page);
  await expect.poll(() => docked(page, /^Learn/)).toBe("sticky");
  await page.setViewportSize({ width: 390, height: 480 });
  await expect.poll(() => docked(page, /^Learn/)).toBe("static");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(() => docked(page, /^Learn/)).toBe("sticky");
});

test("summary: larger text sends the buttons to the end", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await summary(page);
  for (const size of [24, 32]) {
    await textSize(page, size);
    await expect.poll(() => docked(page, /^Learn/)).toBe("static");
  }
  await textSize(page, 16);
  await expect.poll(() => docked(page, /^Learn/)).toBe("sticky");
});

for (const text of ["usual", "doubled"]) {
  test(`quiz results, ${text} text: no focused row under the buttons`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    // Every word met, so that each one missed is due and has "Review these".
    await signedIn(page, 1, dueRows(hsk1Words().length));
    await page.goto("/vocabulary/quiz");
    const options = page
      .getByRole("group", { name: "Answer choices" })
      .getByRole("button");
    const next = page.getByRole("button", { name: /^(Next|See results)/ });
    await expect(options.first()).toBeVisible();
    // Every answer wrong on purpose, so the list is as long as the round.
    const gloss = new Map(hsk1Words().map((w) => [w.word, w.gloss]));
    while (await options.first().isVisible()) {
      const word = await page.getByRole("heading", { level: 1 }).innerText();
      const right = page.getByText(String(gloss.get(word)), { exact: true });
      await options.filter({ hasNot: right }).first().click();
      await expect(page.getByText("Correct answer")).toBeVisible();
      await next.click();
    }
    const again = page.getByRole("button", { name: "Play again" });
    await expect(again).toBeInViewport({ ratio: 1 });
    if (text === "doubled") await page.evaluate(doubleText);
    const listen = page.getByRole("listitem").getByRole("button");
    // A round is 10 questions (docs/srs.md).
    const count = 10;
    await expect(listen).toHaveCount(count);
    await page.getByRole("button", { name: "Back to Vocabulary" }).focus();
    const dockTop = () =>
      page
        .getByRole("button", { name: /^(Review these|Play again)/ })
        .first()
        .boundingBox();
    for (let i = 0; i < count; i++) {
      await page.keyboard.press("Tab");
      const row = await listen.nth(i).boundingBox();
      const button = await dockTop();
      expect((row?.y ?? 0) + (row?.height ?? 0)).toBeLessThanOrEqual(
        button?.y ?? 0,
      );
    }
  });
}
