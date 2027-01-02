// A mock in a real browser, on a made-up paper (e2e/exams). The database is
// answered here: no real project is touched.

import {
  expect,
  test,
  type Page,
  type TestInfo,
  type BrowserContext,
  type Locator,
} from "@playwright/test";
import type { MockRequest } from "../src/data/functions";
import { fits as whole } from "./fits";
import { keptMock, signedIn } from "./learner";
import { write } from "./pen";
import { settle } from "./settle";
import { doubleText } from "./text";

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });
// The first status is the recording's; each option has one of its own.
const status = (page: Page) => page.getByRole("status").first();
// After a page load a check waits first for the screen to be there: a busy
// computer takes longer over that than a check is given.
const arrived = (screen: Locator) => screen.waitFor();
const fits = async (page: Page) => {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ),
  ).toBe(true);
};

for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const)
  test(`Listening plays by itself and goes on, at ${String(width)}px`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height });
    await signedIn(context);
    await page.clock.install();
    await page.goto("/test/mock/full");
    await arrived(button(page, "Begin without saving"));
    // The development server has no worker, so nothing is kept here.
    await expect(status(page)).toContainText("not saved on this device");
    await fits(page);
    await page.screenshot({ path: info.outputPath("intro.png") });
    await button(page, "Begin without saving").click();

    // The recording is real: it starts, and ends, without a touch.
    await expect(status(page)).toHaveText("Playing 1 of 2");
    await button(page, "Picture B").click();
    await expect(button(page, "Picture B")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await fits(page);
    await page.screenshot({
      path: info.outputPath("pictures.png"),
      fullPage: true,
    });
    // The three pictures are seen without scrolling.
    const last = await button(page, "Picture C").boundingBox();
    expect((last?.y ?? height) + (last?.height ?? 0)).toBeLessThanOrEqual(
      height,
    );
    await expect(status(page)).toHaveText("Pause");
    await page.clock.runFor(6_000);
    await expect(status(page)).toContainText("Answer now");

    // A reload returns to the same item, its window still running.
    await page.reload();
    await arrived(button(page, "Picture B"));
    await expect(status(page)).toContainText("Answer now");
    await expect(button(page, "Picture B")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await page.clock.fastForward(16_000);
    await expect(page.getByText("第 2 / 9 题")).toBeVisible();
    // After a reload the browser may want a tap before it plays.
    await expect(status(page)).toHaveText(/Playing 1 of 2|Ready|Paused/);
    await fits(page);
    await page.screenshot({
      path: info.outputPath("replies.png"),
      fullPage: true,
    });

    await button(page, "Leave the mock").click();
    await settle(page);
    await button(page, "Leave").last().click();
    await expect(page).toHaveURL(/\/test\?tab=mock$/);
  });

test("only the tab that opened the mock last has it", async ({
  page,
  context,
}) => {
  await signedIn(context);
  await page.goto("/test/mock/full");
  await button(page, "Begin without saving").click();
  await button(page, "Picture B").click();

  const second = await context.newPage();
  await second.goto("/test/mock/full");
  await arrived(button(second, "Picture B"));
  await expect(button(second, "Picture B")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const moved = (tab: Page) =>
    tab.getByRole("heading", { name: "Open in another tab" });
  await expect(moved(page)).toBeVisible();
  await button(second, "Picture C").click();

  // Taken back once the other tab's answer is stored, as a person would.
  await expect.poll(() => keptMock(page)).toContain('/L1/1":"C"');
  await button(page, "Continue here").click();
  await expect(button(page, "Picture C")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(moved(second)).toBeVisible();
});

// A tab hears of another's writes a moment after the device has them. Here that
// moment lasts until the test ends it: `holdNews` and `tellNews` on the window.
const lateNews = (tab: Page) =>
  tab.addInitScript(() => {
    let holding = false;
    window.BroadcastChannel = class extends BroadcastChannel {
      override set onmessage(hear: (event: MessageEvent) => void) {
        this.addEventListener("message", (event) => {
          if (!holding) hear(event);
        });
      }
    };
    Object.assign(window, {
      holdNews: () => {
        holding = true;
      },
    });
  });
const holdNews = (tab: Page) =>
  tab.evaluate(() => {
    (window as unknown as { holdNews: () => void }).holdNews();
  });

for (const late of ["first", "second"] as const)
  test(`no answer is lost when the ${late} tab hears late of the other`, async ({
    page,
    context,
  }) => {
    await signedIn(context);
    await lateNews(page);
    await page.goto("/test/mock/full");
    await button(page, "Begin without saving").click();
    await button(page, "Picture B").click();

    const second = await context.newPage();
    await lateNews(second);
    await second.goto("/test/mock/full");
    await arrived(button(second, "Picture B"));
    const moved = (tab: Page) =>
      tab.getByRole("heading", { name: "Open in another tab" });
    await expect(moved(page)).toBeVisible();

    if (late === "first") {
      // The first tab takes the mock back before it has heard of the answer.
      await holdNews(page);
      await button(second, "Picture C").click();
      await expect.poll(() => keptMock(page)).toContain('/L1/1":"C"');
      await button(page, "Continue here").click();
      await expect(button(page, "Picture C")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await expect(moved(second)).toBeVisible();
    } else {
      // The second answers before it has heard that the first has the mock.
      await holdNews(second);
      await button(page, "Continue here").click();
      await button(page, "Picture A").click();
      await expect.poll(() => keptMock(page)).toContain('/L1/1":"A"');
      // It finds out as its answer is not taken.
      await button(second, "Picture C").click();
      await expect(moved(second)).toBeVisible();
      await expect(button(page, "Picture A")).toHaveAttribute(
        "aria-pressed",
        "true",
      );
    }
    expect(await keptMock(page)).toContain(
      late === "first" ? '/L1/1":"C"' : '/L1/1":"A"',
    );
  });

test("a tab that has not heard it lost the mock cannot drop it", async ({
  page,
  context,
}) => {
  await signedIn(context);
  await page.goto("/test/mock/full");
  await button(page, "Begin without saving").click();
  await button(page, "Picture B").click();

  const second = await context.newPage();
  await lateNews(second);
  await second.goto("/test/mock/full");
  await arrived(button(second, "Picture B"));
  await holdNews(second);
  await button(page, "Continue here").click();
  await button(page, "Picture A").click();
  await expect.poll(() => keptMock(page)).toContain('/L1/1":"A"');

  await button(second, "Leave the mock").click();
  await settle(second);
  await button(second, "Leave").last().click();
  await expect(second).toHaveURL(/\/test\?tab=mock$/);
  expect(await keptMock(page)).toContain('/L1/1":"A"');
});

// The letter in a picture's corner stays small when the text is large.
async function uncovered(page: Page, group: string | RegExp) {
  await doubleText(page);
  const [first] = await page
    .getByRole("group", { name: group })
    .getByRole("button")
    .all();
  const picture = await first?.locator("img").boundingBox();
  const letter = await first?.locator("span").first().boundingBox();
  expect(
    (letter?.width ?? Infinity) * (letter?.height ?? Infinity),
  ).toBeLessThan((picture?.width ?? 0) * (picture?.height ?? 0) * 0.2);
}

for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const)
  test(`a bank of four pictures stands two to a row, at ${String(width)}px`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height });
    await signedIn(context);
    await page.goto("/test/mock/mini");
    await button(page, "Begin without saving").click();
    const four = page.getByRole("group", { name: "Answers" }).locator("button");
    await expect(four).toHaveCount(4);
    for (const one of await four.all())
      await expect(one).toBeInViewport({ ratio: 1 });
    const [first, second] = await Promise.all(
      (await four.all()).map((one) => one.boundingBox()),
    );
    expect(second?.y).toBe(first?.y);
    await snapper(page, info)("four");
    if (width === 320) await uncovered(page, "Answers");
  });

// Under its sentence too: the made-up mini's Reading bank has four.
test("four pictures of Reading stand two by two, at 320px", async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await signedIn(context);
  await page.clock.install();
  await page.goto("/test/mock/mini");
  await button(page, "Begin without saving").click();
  await expect(status(page)).toHaveText("Playing 1 of 2");
  await expect(status(page)).toHaveText("Pause");
  await page.clock.runFor(6_000);
  await expect(status(page)).toContainText("Answer now");
  await page.clock.fastForward(16_000);
  await button(page, "Start Reading").click();
  const four = page
    .getByRole("group", { name: /^Answers to question/ })
    .locator("button");
  await expect(four).toHaveCount(4);
  const [first, second, third, fourth] = await Promise.all(
    (await four.all()).map((one) => one.boundingBox()),
  );
  expect(second?.y).toBe(first?.y);
  expect(third?.x).toBe(first?.x);
  expect(third?.y).toBeGreaterThan(first?.y ?? Infinity);
  expect(fourth?.y).toBe(third?.y);
  // Larger than three rows would leave them, which this bank does not have.
  const picture = await four.first().locator("img").boundingBox();
  expect(picture?.width).toBeGreaterThanOrEqual(100);
  await snapper(page, info)("four-read");
  // All four are seen without scrolling.
  for (const one of await four.all())
    await expect(one).toBeInViewport({ ratio: 1 });
});

// A bank of six would not fit two by two there, and keeps three to a row.
test("six pictures of Reading stand three to a row, at 320px", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await signedIn(context);
  await toReading(page);
  const six = page
    .getByRole("group", { name: /^Answers to question/ })
    .locator("button");
  await expect(six).toHaveCount(6);
  const [first, , third, fourth] = await Promise.all(
    (await six.all()).map((one) => one.boundingBox()),
  );
  expect(third?.y).toBe(first?.y);
  expect(fourth?.x).toBe(first?.x);
  // Each picture takes its card's width.
  const picture = await six.first().locator("img").boundingBox();
  expect(picture?.width).toBeGreaterThan((first?.width ?? Infinity) * 0.85);
});

// The same under a sentence, on the smallest phone.
test("large text leaves a picture of Reading to be seen", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await signedIn(context);
  await toReading(page);
  await uncovered(page, /^Answers to question/);
});

// A very short real recording.
const SHORT_CLIP = "../assets/audio/r9/r9_088.mp4";

// Through Listening and the pause, to the first page of Reading. The paper's own
// recordings play in real time, half of what a test has: that they play is the
// Listening test's to see, and here every one is a very short one.
async function toReading(page: Page, delivery = "Paper") {
  await page.route("**/audio/**", (route) =>
    route.fulfill({ path: SHORT_CLIP, contentType: "video/mp4" }),
  );
  await page.clock.install();
  await page.goto("/test/mock/full");
  await button(page, delivery).click();
  await button(page, "Begin without saving").click();
  // Past both Listening items, without waiting for them.
  for (const part of ["第一部分", "第二部分"]) {
    await expect(page.getByText(part)).toBeVisible();
    await expect(status(page)).toHaveText("Pause");
    await page.clock.runFor(6_000);
    await expect(status(page)).toContainText("Answer now");
    await page.clock.fastForward(16_000);
  }
  // On a computer there is no pause to count down.
  if (delivery === "Paper") {
    const pause = page.getByRole("timer");
    await expect(pause).toContainText("Pause · ");
    // Over the middle of the button that skips it.
    const skip = button(page, "Skip wait");
    const middle = async (of: Locator) => {
      const box = await of.boundingBox();
      return (box?.x ?? 0) + (box?.width ?? 0) / 2;
    };
    expect(Math.abs((await middle(pause)) - (await middle(skip)))).toBeLessThan(
      2,
    );
    await skip.click();
  } else await button(page, "Start Reading").click();
}

const snapper = (page: Page, info: TestInfo) => async (name: string) => {
  await fits(page);
  await page.screenshot({
    path: info.outputPath(`${name}.png`),
    fullPage: true,
  });
};

// A bank of pictures is two to a row, each picture as wide as its card.
async function twoWide(page: Page) {
  const bank = page.getByRole("group", { name: /^Answers to question/ });
  const boxes = async (part: string) =>
    Promise.all(
      (await bank.locator(part).all()).map((one) => one.boundingBox()),
    );
  const [first, second, third] = await boxes("button");
  const [picture] = await boxes("img");
  expect(second?.y).toBe(first?.y);
  expect(third?.y).toBeGreaterThan(first?.y ?? Infinity);
  expect(picture?.width).toBeGreaterThan((first?.width ?? Infinity) * 0.9);
}

// One question to a page: the sentence, its whole bank and the clock are seen
// together on a phone; on the smallest, the sentence and the clock.
async function together(page: Page, entries: number) {
  await expect(page.getByRole("timer")).toBeInViewport({ ratio: 1 });
  await expect(page.locator("section").first()).toBeInViewport({ ratio: 1 });
  const bank = page.getByRole("group", { name: /^Answers to question/ });
  await expect(bank.getByRole("button")).toHaveCount(entries);
  if ((page.viewportSize()?.width ?? 0) >= 390)
    await expect(bank.getByRole("button").last()).toBeInViewport({ ratio: 1 });
}

const handIn = async (page: Page, section: string) => {
  await button(page, `Hand in ${section}`).click();
  await page.getByRole("button", { name: "Hand in", exact: true }).click();
};

for (const width of [390, 320]) {
  test(`the pause, then Reading to its end, at ${String(width)}px`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(context);
    await toReading(page);
    const snap = snapper(page, info);
    await together(page, 6);
    await twoWide(page);
    await button(page, "Picture A").click();
    await snap("pictures-match");
    await button(page, "Next").click();
    await together(page, 6);
    await button(page, /^B /).click();
    await snap("word-bank");
    await button(page, "Next").click();
    await together(page, 6);
    await button(page, /^D /).click();
    await snap("replies");
    await button(page, "Next").click();
    await button(page, /跑步/).click();
    await snap("passage");

    // A reload returns to the page, with its answers and its one deadline. The
    // screen shows a pick at once and the device has it a moment later.
    await expect.poll(() => keptMock(page)).toContain('/R4/4":"B"');
    await page.reload();
    await arrived(button(page, /跑步/));
    await expect(button(page, /跑步/)).toHaveAttribute("aria-pressed", "true");
    await handIn(page, "Reading");
    await expect(button(page, "Start Writing")).toBeVisible();
  });

  // With the text doubled no word of a button breaks, and nothing leaves the
  // page: a word bank with a long word, and the replies.
  test(`Reading with large text, at ${String(width)}px`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(context);
    await toReading(page);
    const snap = snapper(page, info);
    for (const question of [2, 3]) {
      await button(page, new RegExp(`^Question ${String(question)},`)).click();
      await doubleText(page);
      await whole(page);
      await snap(`doubled-${String(question)}`);
      await page.reload();
    }
  });

  test(`Writing to its end, at ${String(width)}px`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(context);
    await toReading(page);
    const snap = snapper(page, info);
    // Reading, handed in blank.
    await button(page, /^Question 4,/).click();
    await handIn(page, "Reading");
    // Writing: a part, then a character drawn stroke by stroke.
    await button(page, "Start Writing").click();
    await together(page, 6);
    await button(page, /^A /).click();
    await snap("component");
    // On the smallest phone the whole writing box is seen.
    if (width === 320) await page.setViewportSize({ width, height: 568 });
    await button(page, "Next").click();
    await expect(
      page.getByRole("img", { name: /^Draw the missing character/ }),
    ).toBeInViewport({ ratio: 1 });
    // On a low screen it is said that the buttons are further down, and no
    // longer once there is nothing below.
    const more = page.getByText("More ↓");
    if (width === 320) {
      await expect(more).toBeInViewport({ ratio: 1 });
      await button(page, "Next").scrollIntoViewIfNeeded();
      await page.mouse.wheel(0, 2000);
      await expect(more).toBeHidden();
      await page.mouse.wheel(0, -2000);
      await expect(more).toBeInViewport();
    } else await expect(more).toBeHidden();
    await write(page, "学");
    await expect(button(page, /^Question 6, .*answered$/)).toBeVisible();
    // Clear stands close under the box.
    const drawn = await page
      .getByRole("img", { name: /^Draw the missing character/ })
      .boundingBox();
    const clear = await button(page, "Clear").boundingBox();
    expect(
      (clear?.y ?? 0) - ((drawn?.y ?? 0) + (drawn?.height ?? 0)),
    ).toBeLessThan(16);
    // A keyboard's user, and nobody else, is told how to go on from the box.
    const keys = page.getByText("Press Tab to move on.");
    await expect(keys).toBeHidden();
    await page
      .getByRole("img", { name: /^Draw the missing character/ })
      .focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(keys).toBeVisible();
    await snap("character");
  });

  // A whole mock, handed in with a connection: the last page, and the result.
  test(`a sentence, and the mock handed in, at ${String(width)}px`, async ({
    page,
    context,
  }, info) => {
    await page.setViewportSize({ width, height: 844 });
    await signedIn(context);
    const { sent } = await scoring(context);
    await toReading(page);
    const snap = snapper(page, info);
    await button(page, /^Question 4,/).click();
    await handIn(page, "Reading");
    await button(page, "Start Writing").click();
    await button(page, /^Question 7,/).click();
    await page
      .getByRole("textbox", { name: /using 比赛$/ })
      .fill("我喜欢看足球比赛。");
    // The picture is large, and on the smallest phone the box for the sentence
    // is still on the screen under it.
    if (width === 320) await page.setViewportSize({ width, height: 568 });
    const picture = page.locator("section img");
    await expect
      .poll(async () => (await picture.boundingBox())?.width)
      .toBeGreaterThanOrEqual(width === 320 ? 200 : 260);
    await expect(page.getByRole("textbox")).toBeInViewport({ ratio: 1 });
    await snap("sentence");
    await handIn(page, "Writing");
    // The result takes the mock's place.
    await expect(page).toHaveURL(RESULT);
    await expect(page.getByText("223 / 300", { exact: true })).toBeVisible();
    expect(sent.map(({ id }) => page.url().endsWith(id))).toEqual([true]);
  });
}

const RESULT = /\/test\/mock\/results\/[0-9a-f-]{36}$/;

// The stand-ins for the server, which scores what it is sent, and for the
// project, which then has the result. Cut off, the server is not reached: a
// stand-in answers even a browser that is offline.
async function scoring(context: BrowserContext) {
  const sent: MockRequest[] = [];
  const server = { cut: false };
  await context.route("https://api.test/mock/results", (route) => {
    if (server.cut) return route.abort("internetdisconnected");
    if (route.request().method() === "POST")
      sent.push(route.request().postDataJSON() as MockRequest);
    return route.fulfill({
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-headers": "*",
      },
      json: {},
    });
  });
  await context.route("https://supabase.test/**/test_results**", (route) => {
    const [mock] = sent;
    return route.fulfill({
      json:
        mock && route.request().url().includes("mock")
          ? [
              {
                id: mock.id,
                mode: "mock",
                level: mock.level,
                length: mock.length,
                delivery: mock.delivery,
                form_id: mock.formId,
                status: "final",
                created_at: new Date().toISOString(),
                total_items: mock.answers.length,
                correct_items: 2,
                missed: [],
                skills: null,
                asked: null,
                sections: [
                  { id: "L", score: 80 },
                  { id: "R", score: 77 },
                  { id: "W", score: 66 },
                ],
                parts: [],
                total: 223,
                passed: true,
                band: null,
              },
            ]
          : [],
    });
  });
  return { sent, server };
}

// The hub's way in, and back to the last result, on the smallest phone with the
// text doubled.
test("the hub's Mock tab starts a mock and leads to the last one", async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await signedIn(context);
  await context.route("https://supabase.test/**/test_results**", (route) =>
    route.fulfill({
      json: route.request().url().includes("mock")
        ? [
            {
              id: "00000000-0000-4000-8000-00000000000a",
              mode: "mock",
              level: 2,
              length: "full",
              status: "final",
              created_at: "2026-03-01T10:00:00+00:00",
              total_items: 60,
              correct_items: 48,
              missed: [],
              total: 214,
              passed: true,
            },
          ]
        : [],
    }),
  );
  await page.goto("/test?tab=mock");
  const last = page.getByRole("link", { name: /Last HSK 2 full mock/ });
  await arrived(last);
  await expect(last).toContainText("214 / 300 · Estimated");
  await doubleText(page);
  await snapper(page, info)("tab");
  await last.click();
  await expect(page).toHaveURL(/\/test\/mock\/results\//);
  await page.goBack();
  // The hub passes the length picked into the address.
  await button(page, "Mini").click();
  await expect(button(page, "Start HSK 2 mini mock")).toBeVisible();
  await button(page, "Full").click();
  await button(page, "Start HSK 2 full mock").click();
  await expect(button(page, "Begin without saving")).toBeVisible();
});

// A whole mock, handed in without a connection (docs/test-me.md §10).
test("a mock that ends offline is sent when the connection returns", async ({
  page,
  context,
}, info) => {
  await signedIn(context);
  const { sent, server } = await scoring(context);
  await toReading(page, "Computer");
  await button(page, /^Question 4,/).click();
  await handIn(page, "Reading");
  await button(page, "Start Writing").click();
  await button(page, /^Question 6,/).click();
  await page.getByRole("textbox", { name: /pinyin/ }).fill("xue");
  await page.getByRole("button", { name: "学", exact: true }).click();
  await button(page, "Next").click();
  server.cut = true;
  await context.setOffline(true);
  await handIn(page, "Writing");
  await expect(page).toHaveURL(RESULT);
  await expect(
    page.getByText(
      "Saved on this phone. Your results will be ready when you're back online.",
    ),
  ).toBeVisible();
  await snapper(page, info)("offline");
  expect(sent).toHaveLength(0);

  server.cut = false;
  await context.setOffline(false);
  await expect(page.getByText("223 / 300", { exact: true })).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(page.url()).toContain(sent[0]?.id);
  // Every item, blank or not: the one typed is among them.
  expect(sent[0]?.answers).toHaveLength(9);
  expect(sent[0]?.answers.map(({ answer }) => answer)).toContain("学");
});

test("on a computer a character is typed and picked, at 320px", async ({
  page,
  context,
}, info) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await signedIn(context);
  await toReading(page, "Computer");
  await button(page, /^Question 4,/).click();
  await handIn(page, "Reading");
  await button(page, "Start Writing").click();
  await button(page, /^Question 6,/).click();
  await page.getByRole("textbox", { name: /pinyin/ }).fill("xue");
  await page.getByRole("button", { name: "学", exact: true }).click();
  await expect(button(page, /^Question 6, .*answered$/)).toBeVisible();
  await snapper(page, info)("typed");
});
