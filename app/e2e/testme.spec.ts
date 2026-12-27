// A Quick Quiz from start to end in a real browser, with a connection and
// without one. The database is answered here: no real project is touched.

import { boxes } from "./boxes";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fits as allFits } from "./fits";
import { signedIn } from "./learner";
import { doubleText } from "./text";

const { items } = JSON.parse(
  readFileSync("../data/content/quiz/hsk1.json", "utf8"),
) as {
  items: {
    itemId: string;
    answer: { correctKey: string };
    options: { key: string }[];
  }[];
};

type Row = Record<string, unknown>;

// What the database holds, added after the signed-in learner's own answers,
// which it wins over.
async function database(context: BrowserContext) {
  const kept = {
    offline: false,
    results: [] as Row[],
    retests: [] as Row[],
    cleared: [] as string[],
    // How often a result was sent, the same one again included.
    sends: 0,
  };
  const now = () => new Date().toISOString();
  // The level the learner picks has to be kept, or the writes behind it wait.
  const profile = {
    display_name: "Ana",
    hsk_level: 2,
    highest_unlocked_level: 3,
    onboarded: true,
  };
  await context.route("https://supabase.test/rest/v1/**", async (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    const table = pathname.split("/").at(-1);
    const tables = ["test_results", "retest_items", "profiles", "set_level"];
    if (!tables.includes(table ?? "")) {
      await route.fallback();
      return;
    }
    // Playwright answers a routed request even when the page is offline.
    if (kept.offline) {
      await route.abort("internetdisconnected");
      return;
    }
    const method = request.method();
    if (table === "set_level") {
      profile.hsk_level = (
        request.postDataJSON() as { p_level: number }
      ).p_level;
      await route.fulfill({ status: 204 });
    } else if (table === "profiles") {
      await route.fulfill({ json: [profile] });
    } else if (method === "POST") {
      const sent = request.postDataJSON() as Row | Row[];
      const rows = [sent].flat();
      // As the server does, a row that is there already is left as it is.
      if (table === "test_results") {
        kept.sends += 1;
        for (const row of rows)
          if (!kept.results.some((had) => had.id === row.id))
            kept.results.push({ created_at: now(), ...row });
        // The answer is late, as on a slow line.
        await new Promise((done) => setTimeout(done, 1_000));
      } else
        for (const row of rows)
          if (!kept.retests.some((had) => had.item_id === row.item_id))
            kept.retests.push({ added_at: now(), ...row });
      await route.fulfill({ status: 201, json: rows });
    } else if (method === "DELETE") {
      const id = searchParams.get("item_id")?.replace("eq.", "") ?? "";
      kept.cleared.push(id);
      kept.retests = kept.retests.filter((row) => row.item_id !== id);
      await route.fulfill({ json: [{ item_id: id }] });
    } else if (table === "test_results") {
      const mode = searchParams.get("mode")?.replace("eq.", "");
      await route.fulfill({
        json: kept.results.filter((row) => row.mode === mode),
      });
    } else await route.fulfill({ json: kept.retests });
  });
  return kept;
}

// The writes the app still has to hear about.
const unsent = (page: Page) =>
  page.evaluate(async () => {
    const done = <T>(request: IDBRequest<T>) =>
      new Promise<T>((resolve) => {
        request.onsuccess = () => {
          resolve(request.result);
        };
      });
    let count = 0;
    for (const { name = "" } of await indexedDB.databases()) {
      if (!name.startsWith("learner:")) continue;
      const database = await done(indexedDB.open(name));
      count += await done(
        database.transaction("queue").objectStore("queue").count(),
      );
      database.close();
    }
    return count;
  });

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });

const fits = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  );

// Five listening questions, which all belong on the retest list.
async function startQuiz(page: Page) {
  await page.goto("/");
  await page.getByRole("link", { name: /Test Me/ }).click();
  await button(page, "HSK level: HSK 2").click();
  await page.getByText("HSK 1", { exact: true }).click();
  await button(page, "5").click();
  await button(page, "Skills · All 4").click();
  // Within the group: the row above it names the skills that are still on.
  for (const skill of ["Reading", "Pinyin", "Sentences"])
    await page
      .getByRole("group", { name: "Skills" })
      .getByRole("button", { name: skill })
      .click();
  await button(page, "Start 5-question HSK 1 quiz").click();
  await expect(page.getByText("HSK 1 · Listening")).toBeVisible();
  const ids = new URL(page.url()).searchParams.get("q")?.split(",") ?? [];
  expect(ids).toHaveLength(5);
  return ids;
}

async function answerRight(page: Page, id: string) {
  const item = items.find((q) => q.itemId === id);
  const at = item?.options.findIndex((o) => o.key === item.answer.correctKey);
  await page
    .getByRole("group", { name: "Answer choices" })
    .getByRole("button")
    .nth(at ?? -1)
    .click();
  await expect(page.getByText("Correct", { exact: true }).last()).toBeVisible();
}

// Two missed, three right; on to the results.
async function answerAll(page: Page, ids: string[]) {
  for (const [i, id] of ids.entries()) {
    if (i < 2) {
      await button(page, /show explanation/).click();
      const route = button(page, /^Add to Retest/);
      const above = route.locator("xpath=../preceding-sibling::*[1]");
      const [over, under] = await boxes(above, route);
      expect(
        (under?.y ?? 0) - (over?.y ?? 0) - (over?.height ?? 0),
      ).toBeGreaterThanOrEqual(8);
    } else await answerRight(page, id);
    expect(await fits(page)).toBe(true);
    await button(page, i < 4 ? "Next question" : "See results").click();
  }
  await expect(page.getByText("3 of 5 questions right")).toBeVisible();
  await expect(page.getByText("Items missed · 2")).toBeVisible();
}

test("a quiz from the hub to its retest", async ({ context, page }) => {
  await signedIn(context);
  const kept = await database(context);
  const ids = await startQuiz(page);
  await answerAll(page, ids);
  await expect.poll(() => kept.results.length).toBe(1);
  expect(kept.results[0]).toMatchObject({
    total_items: 5,
    correct_items: 3,
  });
  expect(kept.retests).toEqual([]);

  // A reload shows the same results and stores nothing again. Reloading before
  // the app has the answer would rightly send the result a second time.
  await expect.poll(() => unsent(page)).toBe(0);
  await page.reload();
  await expect(page.getByText("3 of 5 questions right")).toBeVisible();

  await button(page, "Save all missed items").click();
  await expect(button(page, "All missed items saved ✓")).toBeDisabled();
  await expect.poll(() => kept.retests.length).toBe(2);
  // Writes go in order, so a result stored again would have gone before these.
  expect(kept.sends).toBe(1);
  expect(await fits(page)).toBe(true);

  await button(page, "New quiz").click();
  await expect(
    page.getByRole("link", { name: /Last HSK 1 quiz 3 of 5 right/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: /2 missed HSK 1 questions/ }).click();
  for (const [i, id] of ids.slice(0, 2).entries()) {
    await expect(page.getByText(`${String(i + 1)} / 2`)).toBeVisible();
    const asked = new URL(page.url()).searchParams.get("q")?.split(",") ?? [];
    expect(asked).toContain(id);
    await answerRight(page, asked[i] ?? "");
    await button(page, i < 1 ? "Next question" : "See results").click();
  }
  await expect(page.getByText("2 of 2 questions right")).toBeVisible();
  await expect.poll(() => kept.cleared.sort()).toEqual(ids.slice(0, 2).sort());
  await button(page, "Done").click();
  await expect(button(page, /Start 5-question/)).toBeVisible();
  await expect(page.getByRole("link", { name: /Retest missed/ })).toBeHidden();
  expect(kept.sends).toBe(1);
});

// docs/build-plan.md, Handoffs: a missed character reaches Writing.
test("a character missed in a quiz is found in Review mistakes", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await database(context);
  // HSK 3's handwriting question: 安, in 安全.
  await page.goto("/test/quiz?level=3&q=hsk3-qq-char-safe");
  await button(page, /not sure/).click();
  await button(page, "See results").click();
  await button(page, "Add to Writing").click();
  await expect(button(page, /Added to Writing/)).toBeVisible();

  // By the app's own buttons: what was saved is not yet on any server.
  await button(page, "New quiz").click();
  await button(page, "Back to Home").click();
  await page.getByRole("link", { name: /Writing$/ }).click();
  await page.getByRole("link", { name: /Review mistakes/ }).click();
  await expect(button(page, /^安 /)).toContainText("Saved from a test");
});

test("a quiz finished with no connection is sent later", async ({
  context,
  page,
}) => {
  await signedIn(context);
  const kept = await database(context);
  const ids = await startQuiz(page);
  kept.offline = true;
  await context.setOffline(true);
  await answerAll(page, ids);
  await button(page, "Save all missed items").click();
  await expect(button(page, "All missed items saved ✓")).toBeDisabled();
  await button(page, "New quiz").click();
  await expect(
    page.getByRole("link", { name: /Last HSK 1 quiz 3 of 5 right/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: /2 missed HSK 1 questions/ }),
  ).toBeVisible();
  expect(kept.results).toEqual([]);
  expect(kept.retests).toEqual([]);

  kept.offline = false;
  await context.setOffline(false);
  await expect.poll(() => kept.results.length, { timeout: 20_000 }).toBe(1);
  await expect.poll(() => kept.retests.length, { timeout: 20_000 }).toBe(2);
});

// The paths of the writing box that can be seen: not those it only clips with,
// and none that is faded out.
const drawn = (page: Page) =>
  page.locator("svg:has(> defs) > :not(defs) path").evaluateAll(
    (paths) =>
      paths.filter((path) => {
        for (let at: Element | null = path; at; at = at.parentElement) {
          const { display, opacity } = getComputedStyle(at);
          if (display === "none" || opacity === "0") return false;
        }
        return true;
      }).length,
  );

test("a character asked from memory has no outline to trace", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await database(context);
  await page.goto("/test/quiz?level=3&q=hsk3-qq-char-safe");
  // The box is up and its character loaded, hidden.
  await expect(
    page.locator("svg:has(> defs) > :not(defs) path").first(),
  ).toBeAttached();
  await expect.poll(() => drawn(page)).toBe(0);
  await button(page, /not sure/).click();
  await expect.poll(() => drawn(page)).toBeGreaterThan(0);
});

test("with much missed the way on stays in view", async ({ context, page }) => {
  await signedIn(context);
  await database(context);
  const ids = items.slice(0, 5).map((item) => item.itemId);
  await page.goto(`/test/quiz?level=1&q=${ids.join(",")}`);
  for (const [i] of ids.entries()) {
    await button(page, /show explanation/).click();
    await button(page, i < 4 ? "Next question" : "See results").click();
  }
  await expect(page.getByText("Items missed · 5")).toBeVisible();
  await expect(button(page, "New quiz")).toBeInViewport({ ratio: 1 });
  await expect(button(page, "Retest missed")).toBeHidden();

  // A missed word's button reached by keyboard comes to rest above those
  // docked, also when it was behind them.
  const rows = page.getByRole("listitem").getByRole("button");
  const docked = button(page, "New quiz");
  for (let row = 0; row < ids.length; row++) {
    await (row === 0 ? button(page, "By skill") : rows.nth(row - 1)).evaluate(
      (before) => {
        before.focus({ preventScroll: true });
      },
    );
    await rows.nth(row).evaluate((next) => {
      scrollBy(0, next.getBoundingClientRect().bottom - innerHeight);
    });
    await page.keyboard.press("Tab");
    await expect(rows.nth(row)).toBeFocused();
    const top = (await docked.boundingBox())?.y ?? 0;
    const at = await rows.nth(row).boundingBox();
    expect((at?.y ?? 0) + (at?.height ?? 0)).toBeLessThanOrEqual(top);
  }
});

// With a question waiting for a retest there are two buttons to stay above.
for (const waiting of [false, true])
  test(`with doubled text no control is focused behind the buttons${waiting ? ", a retest waiting" : ""}`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await signedIn(context);
    const { retests } = await database(context);
    const ids = items
      .filter((item) => item.answer.correctKey)
      .slice(0, 10)
      .map((item) => item.itemId);
    if (waiting)
      retests.push({
        item_id: ids[0],
        level: 1,
        added_at: "2026-12-01T00:00:00Z",
      });
    await page.goto(`/test/quiz?level=1&q=${ids.join(",")}`);
    for (const [i, id] of ids.entries()) {
      if (i < 3) await button(page, /show explanation/).click();
      else await answerRight(page, id);
      await button(page, i < 9 ? "Next question" : "See results").click();
    }
    await expect(page.getByText("Items missed · 3")).toBeVisible();
    await expect(button(page, "Retest missed")).toHaveCount(waiting ? 1 : 0);
    await doubleText(page);
    // The first of the docked buttons.
    const docked = button(page, waiting ? "Retest missed" : "New quiz");
    await button(page, "Back to Test Me").focus();
    // By skill, the three missed words and Save all.
    for (let tabs = 0; tabs < 5; tabs++) {
      await page.keyboard.press("Tab");
      const at = await page.locator(":focus").boundingBox();
      const top = (await docked.boundingBox())?.y ?? 0;
      expect((at?.y ?? 0) + (at?.height ?? 0)).toBeLessThanOrEqual(top);
    }
    await expect(button(page, "Save all missed items")).toBeFocused();
  });

for (const width of [320, 390]) {
  test(`the skills row fits ${String(width)} px, opened and with large text`, async ({
    context,
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(context);
    await database(context);
    await page.goto("/test");
    await button(page, "Skills · All 4").click();
    const skills = page.getByRole("group", { name: "Skills" });
    await skills.getByRole("button", { name: "Listening" }).click();
    // The longest the row gets: every name but one.
    const row = button(page, /^Skills · Reading/);
    await expect(row).toBeVisible();
    await doubleText(page);
    await allFits(page);
    await row.click();
    await expect(skills).toBeHidden();
    await allFits(page);
  });
}

test("forced colours keep the hub's selected tab readable", async ({
  context,
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await signedIn(context);
  await database(context);
  await page.goto("/test");
  const text = await page.evaluate(() => {
    const probe = document.body.appendChild(document.createElement("div"));
    probe.style.forcedColorAdjust = "none";
    probe.style.color = "HighlightText";
    return getComputedStyle(probe).color;
  });
  // Also the muted one, once it is selected.
  await button(page, "HSK level: HSK 2").click();
  await page.getByText("HSK 1", { exact: true }).click();
  for (const name of ["Quick Quiz", "HSK Mock", "Speaking (3+)"]) {
    const tab = page.getByRole("tab", { name });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-selected", "true");
    await expect(tab).toHaveCSS("color", text);
  }
});

test("only a muted tab of the hub is grey, at any level", async ({
  context,
  page,
}) => {
  await signedIn(context);
  await database(context);
  await page.goto("/test");
  await button(page, "HSK level: HSK 2").click();
  await page.getByText("HSK 1", { exact: true }).click();
  const colour = (name: string) =>
    page
      .getByRole("tab", { name })
      .evaluate((tab) => getComputedStyle(tab).color);
  const chosen = await colour("Quick Quiz");
  await expect.poll(() => colour("HSK Mock")).toBe(chosen);
  expect(await colour("Speaking (3+)")).not.toBe(chosen);

  await button(page, "HSK level: HSK 1").click();
  await page.getByText("HSK 3", { exact: true }).click();
  await expect.poll(() => colour("HSK Speaking")).toBe(chosen);
  expect(await colour("HSK Mock")).toBe(chosen);
});

test("a miss of a mock is retested from its paper", async ({
  context,
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await signedIn(context);
  const kept = await database(context);
  kept.retests.push({
    item_id: "hsk2-full-1/L1/1",
    level: 2,
    added_at: "2026-12-01T00:00:00Z",
  });
  await page.goto("/test");
  await expect(page.getByText("1 missed HSK 2 question")).toBeVisible();
  await page.getByRole("link", { name: /Retest missed/ }).click();
  await expect(page.getByText("Listen, then pick the picture")).toBeVisible();
  await expect(button(page, "Listen: the recording")).toBeVisible();
  await allFits(page);
  await doubleText(page);
  await allFits(page);
  await page.screenshot({
    path: "test-results/retest-picture.png",
    fullPage: true,
  });
  // The paper's right answer is A.
  await page
    .getByRole("group", { name: "Answer choices" })
    .getByRole("button", { name: /^A / })
    .click();
  await expect(page.getByText("Correct", { exact: true }).last()).toBeVisible();
  await expect.poll(() => kept.cleared).toEqual(["hsk2-full-1/L1/1"]);
});
