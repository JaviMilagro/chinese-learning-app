// A talk in a real browser (docs/talk-to-me.md §4.2), with a stand-in for
// ElevenLabs' SDK and for the server.

import {
  expect,
  test,
  type BrowserContext,
  type Page,
  type Route,
} from "@playwright/test";
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { boxes } from "./boxes";
import { builtApp } from "./built";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { asleep, saysWaking } from "./sleeping";
import { settle } from "./settle";
import { doubleText } from "./text";

// The browser's made-up microphone.
test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

// In place of the SDK's module as the development server serves it. 小雅 says
// her first line and the two go on, the learner at length.
interface Tip {
  zh: string;
  pinyin: string;
  note: string;
}
const TIP: Tip = {
  zh: "两碗米饭",
  pinyin: "liǎng wǎn mǐfàn",
  note: "Food in a bowl is counted with 碗, not with 个.",
};
// As much as a tip may hold.
const LONG_TIP: Tip = {
  zh: "我今天很忙上午去学校上课下午跟朋友一起去商店买东西晚上回家吃饭看书然后睡觉休息",
  pinyin: "wǒ jīntiān hěn máng ".repeat(10).slice(0, 200),
  note: "Say it in this order. ".repeat(10).slice(0, 200),
};

const sdk = (turns: number, tip?: Tip) => `export const Conversation = {
  async startSession(options) {
    window.loseCall = () => options.onDisconnect({ reason: "error", context: { type: "connection_state_changed" } });
    setTimeout(() => {
      options.onMessage({ role: "agent", message: options.overrides.agent.firstMessage });
      for (let at = 1; at < ${String(turns)}; at++)
        options.onMessage({ role: at % 2 ? "user" : "agent", message: "我今天很忙，上午去学校上课，下午跟朋友一起去商店买东西。" });
      ${tip ? `options.clientTools.emit_inline_tip(${JSON.stringify(tip)});` : ""}
    });
    return {
      getId: () => "conv_1",
      setMicMuted() {},
      isOpen() { return true; },
      sendUserMessage(text) {
        if (text.startsWith("starter_picked: "))
          options.onMessage({ role: "agent", message: text.slice("starter_picked: ".length) });
        const more = window.longHelp ? "Say it in this order. ".repeat(12) : "";
        if (text === "user_requested_help") options.clientTools.emit_help_suggestions({
          lastLineEn: "The weather is nice today. What are you going to do?" + more,
          zh1: "我想去公园走走。", pinyin1: "Wǒ xiǎng qù gōngyuán zǒuzou.", english1: "I want to take a walk in the park." + more,
          zh2: "我在家看书。", pinyin2: "Wǒ zài jiā kàn shū.", english2: more ? more.slice(0, 180) + "Last words." : "I am reading at home.",
        });
      },
      async endSession() {},
    };
  },
};`;

type Answer = (route: Route) => Promise<void> | void;
const headers = { "access-control-allow-origin": "*" };
const answers =
  (json: unknown, status = 200): Answer =>
  (route) =>
    route.fulfill({ json, status, headers });

// `finished` answers the finish of a talk: too short, unless said otherwise.
async function standIns(
  context: BrowserContext,
  turns = 2,
  finished: Answer = answers({ feedback: null, reason: "too_short" }),
  tip?: Tip,
) {
  await signedIn(context);
  await context.route("**/.vite/deps/@elevenlabs_client.js*", (route) =>
    route.fulfill({ body: sdk(turns, tip), contentType: "text/javascript" }),
  );
  await context.route("https://api.test/health", (route) =>
    route.fulfill({ json: { ok: true, open: ["talk"] }, headers }),
  );
  const finishes: unknown[] = [];
  await context.route("https://api.test/talk/sessions**", (route) => {
    if (route.request().url().endsWith("/pinyin"))
      return route.fulfill({
        headers,
        json: {
          pinyin:
            "Wǒ jīntiān hěn máng, shàngwǔ qù xuéxiào shàngkè, xiàwǔ gēn péngyou yìqǐ qù shāngdiàn mǎi dōngxi.",
        },
      });
    if (route.request().url().endsWith("/finish")) {
      finishes.push(route.request().postDataJSON());
      return finished(route);
    }
    return route.fulfill({
      headers,
      json: {
        sessionId: "2b6f0cc9-0c4f-4b8e-9f0e-6a3f5d1b7c11",
        connection: {
          conversationToken: "stand-in",
          dynamicVariables: {},
          firstMessage: "你好！今天天气不错，你准备做什么？",
          speed: 1,
        },
        maxSeconds: 300,
      },
    });
  });
  return finishes;
}

const start = async (page: Page) => {
  await page.goto("/talk");
  await button(page, "Start talking").click();
};

test("from the start screen to a talk and back, and the talk is finished", async ({
  page,
  context,
}) => {
  const finishes = await standIns(context);
  await page.goto("/talk");
  await button(page, "Start talking").click();
  await expect(page.getByRole("status")).toHaveText("Listening to you");
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await button(page, "Mute").click();
  await expect(page.getByRole("status")).toHaveText("Muted");
  await button(page, "End").click();
  await expect(
    page.getByText("Chat was too short for feedback."),
  ).toBeVisible();
  await button(page, "Back to Talk To Me").first().click();
  await expect(button(page, "Start talking")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/talk");
  await expect.poll(() => finishes).toHaveLength(1);
  expect(finishes[0]).toMatchObject({
    conversationId: "conv_1",
    turns: [{ speaker: "agent" }, { speaker: "user" }],
  });
  // The talk's screen is not left behind the start screen.
  await page.goBack();
  await expect(page.getByRole("status")).toHaveCount(0);
});

for (const width of [320, 390])
  for (const large of [false, true])
    test(`a talk at ${String(width)}px${large ? ", text twice its size" : ""}`, async ({
      page,
      context,
    }, info) => {
      await standIns(context);
      await page.setViewportSize({ width, height: 844 });
      await page.goto("/talk");
      await button(page, "Give me a topic").click();
      // A sheet just opened takes no press yet.
      await settle(page);
      await page.getByRole("dialog").getByRole("link").first().click();
      await expect(button(page, "End")).toBeVisible();
      await expect(page.getByRole("listitem")).toHaveCount(2);
      // Under 小雅's line and the learner's.
      await expect(page.locator('li [lang="zh-Latn"]')).toHaveCount(2);
      await expect(button(page, "Pinyin")).toBeInViewport({ ratio: 1 });
      if (large) await doubleText(page);
      await fits(page);
      await button(page, "End").scrollIntoViewIfNeeded();
      await expect(button(page, "End")).toBeInViewport();
      await page.screenshot({
        path: info.outputPath(
          `live-${String(width)}${large ? "-large" : ""}.png`,
        ),
        fullPage: true,
      });
    });

const MADE = {
  sessionId: "2b6f0cc9-0c4f-4b8e-9f0e-6a3f5d1b7c11",
  topic: null,
  level: 3,
  durationSeconds: 220,
  turnCount: 8,
  learnerTurnCount: 4,
  takeaway: "You kept the conversation about your weekend going.",
  grammarUsed: [
    {
      grammarId: "G3-001",
      pattern: "因为…… 所以…… (yīnwèi…… suǒyǐ……)",
      note: "You gave your reason clearly.",
    },
  ],
  fixes: [
    {
      id: "fix1",
      wrongZh: "我吃了两个米饭",
      wrongPy: "wǒ chī le liǎng ge mǐfàn",
      rightZh: "我吃了两碗米饭",
      rightPy: "wǒ chī le liǎng wǎn mǐfàn",
      note: "Rice comes in bowls: 碗 (wǎn).",
      grammarId: null,
    },
  ],
  practicePhrases: [
    {
      id: "pr1",
      word: "饭馆",
      pinyin: "fànguǎn",
      reasonTag: "hesitated",
      note: "Say it in one go.",
    },
  ],
  words: [
    { word: "饭馆", pinyin: "fànguǎn", level: 2, meanings: ["restaurant"] },
    { word: "菜单", pinyin: "càidān", level: 3, meanings: ["menu"] },
  ],
};

// Each state of the screen after a talk, on a phone (talk-to-me.md §4.3, §8).
const AFTER: [string, Answer, string][] = [
  ["waiting", () => new Promise(() => {}), "Getting your feedback."],
  [
    "made",
    answers({ feedback: MADE }),
    "You kept the conversation about your weekend going.",
  ],
  [
    "no-fixes",
    answers({ feedback: { ...MADE, fixes: [] } }),
    "No fixes needed — smooth conversation!",
  ],
  [
    "too-short",
    answers({ feedback: null, reason: "too_short" }),
    "Chat was too short for feedback.",
  ],
  [
    "used-up",
    answers({ feedback: null, reason: "cap_reached" }),
    "Today's feedback is used up.",
  ],
  [
    "failed",
    answers({ error: { code: "provider_unavailable" } }, 503),
    "The feedback could not be made.",
  ],
  ["offline", (route) => route.abort(), "You are offline."],
  [
    "signed-out",
    answers({ error: { code: "not_signed_in" } }, 401),
    "Please sign in again.",
  ],
];

for (const [state, finished, says] of AFTER)
  test(`after a talk: ${state}`, async ({ page, context }, info) => {
    await standIns(context, 2, finished);
    await page.setViewportSize({ width: 390, height: 844 });
    await start(page);
    await expect(page.getByRole("listitem")).toHaveCount(2);
    if (state === "offline") await context.setOffline(true);
    await button(page, "End").click();
    await expect(page.getByText(says)).toBeVisible();
    await expect(button(page, "Reload")).toHaveCount(0);
    await fits(page);
    await page.screenshot({
      path: info.outputPath(`after-${state}.png`),
      fullPage: true,
    });
  });

// Without scroll-state, as in Firefox and Safari, the fill under the docked
// button is drawn also when it is not stuck, over what is near it (ui/Dock).
test("the way back after the docked button can be pressed at its top", async ({
  page,
  context,
}) => {
  await page.route("**/*.css", async (route) => {
    const response = await route.fetch();
    const css = await response.text();
    await route.fulfill({
      response,
      body: css.replaceAll("scroll-state", "scroll-off"),
    });
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await standIns(context);
  await start(page);
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await button(page, "End").click();
  await expect(page.getByText("Chat was too short")).toBeVisible();
  const back = button(page, "Back to Talk To Me").last();
  await back.scrollIntoViewIfNeeded();
  const hit = await back.evaluate((b) => {
    const { x, y, width } = b.getBoundingClientRect();
    return document.elementFromPoint(x + width / 2, y + 2) === b;
  });
  expect(hit).toBe(true);
  // The fill ends in the gap above it.
  const reach = await button(page, "New talk").evaluate(
    (b) => getComputedStyle(b.parentElement as Element, "::before").bottom,
  );
  expect(reach).toBe("-12px");
});

test("a lost call ends in its feedback, which says so", async ({
  page,
  context,
}) => {
  await standIns(context);
  await page.setViewportSize({ width: 320, height: 640 });
  await start(page);
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await page.evaluate(() => {
    (window as unknown as { loseCall: () => void }).loseCall();
  });
  await expect(page.getByText("The connection was lost.")).toBeVisible();
  await expect(button(page, "New talk")).toBeVisible();
  await doubleText(page);
  await fits(page);
});

test("a finish that failed is not taken over by a second tab", async ({
  page,
  context,
}) => {
  let up = false;
  const finishes = await standIns(context, 2, (route) =>
    up
      ? answers({ feedback: null, reason: "too_short" })(route)
      : answers({ error: { code: "provider_unavailable" } }, 503)(route),
  );
  await start(page);
  await expect(page.getByRole("listitem")).toHaveCount(2);
  await button(page, "End").click();
  await expect(page.getByText("The feedback could not be made.")).toBeVisible();
  up = true;
  const other = await context.newPage();
  await other.goto("/talk");
  await expect(button(other, "Start talking")).toBeVisible();
  // Its sending of the kept talks has had its turn.
  await other.evaluate(() =>
    navigator.locks.request("talk-kept", () => undefined),
  );
  expect(finishes).toHaveLength(1);
  await other.close();
  await button(page, "Try again").click();
  await expect(
    page.getByText("Chat was too short for feedback."),
  ).toBeVisible();
  expect(finishes).toHaveLength(2);
  expect(finishes[1]).toEqual(finishes[0]);
});

// Twenty turns: only they scroll, and nothing is scrolled by the test.
for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1280, 800],
] as const)
  test(`a long talk at ${String(width)}x${String(height)} keeps the rest in view`, async ({
    page,
    context,
  }, info) => {
    await standIns(context, 20);
    await page.setViewportSize({ width, height });
    await start(page);
    await expect(page.getByRole("listitem")).toHaveCount(20);
    await expect(page.getByRole("listitem").last()).toBeInViewport();
    for (const part of [
      page.getByRole("heading"),
      button(page, "Back to Talk To Me"),
      page.getByRole("status"),
      button(page, "Mute"),
      button(page, "End"),
    ])
      await expect(part).toBeInViewport({ ratio: 1 });
    // End sits at the foot of the window, on the page's padding.
    const end = await button(page, "End").boundingBox();
    expect(height - ((end?.y ?? 0) + (end?.height ?? 0))).toBeLessThan(24);
    await page.screenshot({
      path: info.outputPath(`long-${String(width)}.png`),
    });
  });

for (const large of [false, true])
  test(`a tip opens and fits (double text: ${String(large)})`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await standIns(context, 2, undefined, TIP);
    await start(page);
    const tip = page.getByRole("button", { name: /^Tip:/ });
    await tip.click();
    await expect(page.getByText(/counted with 碗/)).toBeVisible();
    if (large) await doubleText(page);
    await fits(page);
    await tip.scrollIntoViewIfNeeded();
    await expect(tip).toBeInViewport({ ratio: 1 });
    await expect(button(page, "End")).toBeVisible();
  });

for (const [width, height, tip] of [
  [390, 844, LONG_TIP],
  [390, 844, TIP],
  [320, 640, TIP],
] as const)
  test(`the last tip's note comes into view at ${String(width)}px (${String(tip.zh.length)} characters)`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height });
    await standIns(context, 8, undefined, tip);
    await start(page);
    const toggle = page.getByRole("button", { name: /^Tip:/ });
    await toggle.click();
    // Nothing here scrolls to it.
    await expect(page.getByText(tip.note.trim())).toBeInViewport({ ratio: 1 });
  });

for (const large of [false, true])
  test(`the help drawer fits (double text: ${String(large)})`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await standIns(context);
    await start(page);
    await button(page, "I'm stuck").click();
    const help = page.getByRole("region", { name: "English help" });
    await expect(help).toContainText("I am reading at home.");
    if (large) await doubleText(page);
    await fits(page);
    await help.getByText("I am reading at home.").scrollIntoViewIfNeeded();
    await expect(help.getByText("I am reading at home.")).toBeInViewport({
      ratio: 1,
    });
    await button(page, "Hide help").click();
    await expect(help).toHaveCount(0);
    await expect(button(page, "End")).toBeVisible();
  });

// As much as the drawer may hold.
for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const)
  test(`a long help drawer leaves End on the screen at ${String(width)}x${String(height)}`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height });
    await standIns(context, 8);
    await context.addInitScript(() => {
      (window as unknown as { longHelp: boolean }).longHelp = true;
    });
    await start(page);
    await button(page, "I'm stuck").click();
    const help = page.getByRole("region", { name: "English help" });
    await expect(help).toContainText("You could say:");
    for (const name of ["Hide help", "End"])
      await expect(button(page, name)).toBeInViewport({ ratio: 1 });
    // It scrolls inside, down to its last line.
    await help.getByText("Last words.").last().scrollIntoViewIfNeeded();
    await expect(help.getByText("Last words.").last()).toBeInViewport();
  });

for (const [width, height, large] of [
  [375, 667, false],
  [320, 568, false],
  [390, 844, true],
] as const)
  test(`End and the replies are in view at ${String(width)}x${String(height)} (double text: ${String(large)})`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height });
    await standIns(context, 8);
    await start(page);
    await button(page, "I'm stuck").click();
    const help = page.getByRole("region", { name: "English help" });
    await expect(help).toContainText("You could say:");
    // With the text doubled the box scrolls inside, and keeps End on the screen.
    if (large) await doubleText(page);
    else
      for (const reply of ["我想去公园走走。", "我在家看书。"])
        await expect(help.getByText(reply)).toBeInViewport({ ratio: 1 });
    for (const name of ["Hide help", "End"])
      await expect(button(page, name)).toBeInViewport({ ratio: 1 });
  });

test("where even the least does not fit, the help keeps some room", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await standIns(context, 8);
  await start(page);
  await button(page, "I'm stuck").click();
  const help = page.getByRole("region", { name: "English help" });
  await expect(help).toContainText("You could say:");
  await doubleText(page);
  // The page scrolls instead.
  expect((await help.boundingBox())?.height).toBeGreaterThan(100);
  await button(page, "End").scrollIntoViewIfNeeded();
  await expect(button(page, "End")).toBeInViewport({ ratio: 1 });
});

for (const large of [false, true])
  test(`a starter fits and is asked (double text: ${String(large)})`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    // 小雅 has asked and the learner has not spoken yet.
    await standIns(context, 1);
    await start(page);
    const starter = page.getByRole("button", { name: /^Talk about:/ });
    // Typed out, its English stands under it.
    await expect(starter).toContainText("Tell me about a good friend.");
    if (large) await doubleText(page);
    await fits(page);
    if (!large) await expect(button(page, "End")).toBeInViewport({ ratio: 1 });
    // With the text doubled its place scrolls inside, down to its last line.
    const last = starter.getByText("Tell me about a good friend.");
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport({ ratio: 1 });
    if (!large) await expect(starter).toBeInViewport({ ratio: 1 });
    await starter.click();
    await expect(page.getByRole("listitem")).toHaveCount(2);
    await expect(starter).toHaveCount(0);
  });

for (const [width, height, large] of [
  [390, 844, false],
  [320, 568, false],
  [390, 844, true],
  [375, 667, true],
] as const)
  test(`nothing moves as the starters change at ${String(width)}x${String(height)} (double text: ${String(large)})`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height });
    await page.clock.install();
    // 小雅 has asked and the learner has not spoken yet.
    await standIns(context, 1);
    await start(page);
    await expect(page.getByRole("status")).toHaveText("Listening to you");
    const starter = page.getByRole("button", { name: /^Talk about:/ });
    await expect(starter).toBeVisible();
    if (large) {
      await doubleText(page);
      // The list is followed again, as after anything that changes what fits.
      await button(page, "Pinyin").click();
      await button(page, "Pinyin").click();
    }
    // Where the things around the starter stand, on the page.
    const stands = () =>
      page.evaluate(() => {
        const list = document.querySelector("ol");
        const end = [...document.querySelectorAll("button")].find(
          (button) => button.textContent === "End",
        );
        const newest = list?.querySelector("li:last-child");
        if (!list || !end || !newest) throw new Error("no talk on the screen");
        return {
          end: Math.round(end.getBoundingClientRect().top + window.scrollY),
          list: list.clientHeight,
          // How much of the newest line lies under the list's edge.
          hidden: Math.max(
            0,
            Math.round(
              newest.getBoundingClientRect().bottom -
                list.getBoundingClientRect().bottom,
            ),
          ),
        };
      });
    await expect.poll(async () => (await stands()).hidden).toBe(0);
    const first = await stands();
    const seen = new Set<string>();
    // Through every starter of the level, typing and whole.
    for (let step = 0; step < 90 && seen.size < 7; step++) {
      await page.clock.runFor(700);
      seen.add((await starter.getAttribute("aria-label")) ?? "");
      expect(await stands()).toEqual(first);
    }
    expect(seen.size).toBe(7);
    if (!large) await expect(button(page, "End")).toBeInViewport({ ratio: 1 });
  });

for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const)
  test(`nothing moves while the link is away at ${String(width)}px`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height });
    await standIns(context, 1);
    await start(page);
    const starter = page.getByRole("button", { name: /^Talk about:/ });
    await expect(starter).toBeVisible();
    const around = () =>
      boxes(
        page.getByRole("log", { name: "Live conversation" }),
        button(page, "I'm stuck"),
        button(page, "End"),
      );
    await settle(page);
    const before = await around();
    await context.setOffline(true);
    await expect(page.getByRole("status")).toHaveText("Reconnecting…");
    await expect(starter).toBeHidden();
    await expect(page.getByText("Or talk about…")).toBeHidden();
    await expect(button(page, "I'm stuck")).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(await around()).toEqual(before);
    await context.setOffline(false);
    await expect(starter).toBeVisible();
  });

for (const width of [390, 375, 320])
  test(`a topic's title keeps its Chinese whole, in two lines, at ${String(width)}px`, async ({
    page,
    context,
  }) => {
    const titles = [1, 2, 3].flatMap((level) =>
      (
        JSON.parse(
          readFileSync(
            `../data/content/talk/hsk${String(level)}.json`,
            "utf-8",
          ),
        ) as { topics: { title: string; hanzi: string }[] }
      ).topics.map(({ title, hanzi }) => [title, hanzi] as const),
    );
    await page.setViewportSize({ width, height: 844 });
    await standIns(context, 1);
    await page.goto("/talk");
    await button(page, "Give me a topic").click();
    // A sheet just opened takes no press yet.
    await settle(page);
    await page.getByRole("dialog").getByRole("link").first().click();
    await expect(page.getByRole("status")).toHaveText("Listening to you");
    // Every topic's title in its place in turn.
    const worst = await page.getByRole("heading").evaluate((heading, all) => {
      const line = parseFloat(getComputedStyle(heading).lineHeight);
      return all.map(([title, hanzi]) => {
        heading.textContent = `${title} · ${hanzi}`;
        const chinese = document.createRange();
        const words = heading.firstChild;
        if (!words) throw new Error("no title");
        chinese.setStart(words, title.length + 3);
        chinese.setEnd(words, title.length + 3 + hanzi.length);
        return {
          title,
          broken: chinese.getClientRects().length > 1,
          lines: Math.round(heading.clientHeight / line),
        };
      });
    }, titles);
    expect(worst.filter((each) => each.broken || each.lines > 2)).toEqual([]);
    await fits(page);
  });

test("the two halves of the help read as two", async ({ page, context }) => {
  await standIns(context);
  await start(page);
  await button(page, "I'm stuck").click();
  const help = page.getByRole("region", { name: "English help" });
  const looks = (text: string) =>
    help.getByText(text).evaluate((label) => {
      const { fontSize, color, marginTop } = getComputedStyle(label);
      return { fontSize, color, marginTop };
    });
  const said = await looks("小雅 just said");
  const could = await looks("You could say:");
  expect(could).toEqual({ ...said, marginTop: "10px" });
});

for (const large of [false, true])
  test(`a refused microphone says how to allow it (double text: ${String(large)})`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await standIns(context);
    await context.addInitScript(() => {
      navigator.mediaDevices.getUserMedia = () =>
        Promise.reject(new DOMException("", "NotAllowedError"));
    });
    await start(page);
    await expect(page.getByRole("status")).toContainText(
      "Microphone access is off.",
    );
    if (large) await doubleText(page);
    await fits(page);
    await expect(
      page.getByText("No microphone audio is stored."),
    ).toBeVisible();
    await button(page, "Try again").scrollIntoViewIfNeeded();
    await expect(button(page, "Try again")).toBeInViewport({ ratio: 1 });
  });

test("a reload of the talk goes to the start screen and finishes it", async ({
  page,
  context,
}) => {
  const finishes = await standIns(context);
  await start(page);
  await expect(page.getByRole("status")).toHaveText("Listening to you");
  await page.reload();
  await expect(button(page, "Start talking")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/talk");
  await expect
    .poll(() => finishes)
    .toEqual([{ conversationId: "conv_1", turns: [] }]);
});

// The build, where the SDK is a file of its own, gone as after a new release:
// the host answers with the page.
test.describe("in the build", () => {
  test.use({ serviceWorkers: "block" });
  test("a talk whose SDK is gone offers Reload and books no time", async ({
    page,
    context,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const app = await builtApp();
    await standIns(context);
    let asked = 0;
    let gone = 0;
    page.on("request", (request) => {
      if (request.url().startsWith("https://api.test/talk/")) asked += 1;
    });
    await context.route(`${baseURL ?? ""}/**`, (route) => {
      const { pathname } = new URL(route.request().url());
      const file = join(app, pathname);
      const sdk = pathname.startsWith("/assets/elevenLabsSdk-");
      if (sdk) gone += 1;
      const found = !sdk && existsSync(file) && statSync(file).isFile();
      return route.fulfill({ path: found ? file : join(app, "index.html") });
    });
    // This build has no address of the server: what it last said is open stands.
    await context.addInitScript(() => {
      localStorage.setItem("open-sections", JSON.stringify(["talk"]));
    });
    await start(page);
    await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("could not start");
    await expect(button(page, "Try again")).toHaveCount(0);
    expect(gone).toBeGreaterThan(0);
    expect(asked).toBe(0);
  });
});

// The start screen was left open long enough for the server to sleep again.
test("a talk waits for a server that has gone to sleep, and says so", async ({
  page,
  context,
}) => {
  await standIns(context);
  await page.clock.install();
  await page.goto("/talk");
  await expect(button(page, "Start talking")).toBeVisible();
  const wake = await asleep(context, ["talk"]);
  let booked = 0;
  page.on("request", (request) => {
    if (request.url().endsWith("/talk/sessions")) booked += 1;
  });
  await page.clock.fastForward("16:00");
  await button(page, "Start talking").click();
  await page.clock.runFor(2000);
  await saysWaking(page, "talk-live");
  expect(booked).toBe(0);
  wake();
  await expect(page.getByRole("status")).toHaveText("Listening to you");
  expect(booked).toBe(1);
});
