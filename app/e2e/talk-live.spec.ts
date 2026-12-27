// A talk in a real browser (docs/talk-to-me.md §4.2), with a stand-in for
// ElevenLabs' SDK and for the server.

import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { builtApp } from "./built";
import { fits } from "./fits";
import { signedIn } from "./learner";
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
const sdk = (turns: number) => `export const Conversation = {
  async startSession(options) {
    setTimeout(() => {
      options.onMessage({ role: "agent", message: options.overrides.agent.firstMessage });
      for (let at = 1; at < ${String(turns)}; at++)
        options.onMessage({ role: at % 2 ? "user" : "agent", message: "我今天很忙，上午去学校上课，下午跟朋友一起去商店买东西。" });
    });
    return {
      getId: () => "conv_1",
      setMicMuted() {},
      async endSession() {},
    };
  },
};`;

async function standIns(context: BrowserContext, turns = 2) {
  await signedIn(context);
  await context.route("**/.vite/deps/@elevenlabs_client.js*", (route) =>
    route.fulfill({ body: sdk(turns), contentType: "text/javascript" }),
  );
  const headers = { "access-control-allow-origin": "*" };
  await context.route("https://api.test/health", (route) =>
    route.fulfill({ json: { ok: true, open: ["talk"] }, headers }),
  );
  const finishes: unknown[] = [];
  await context.route("https://api.test/talk/sessions**", (route) => {
    const finish = route.request().url().endsWith("/finish");
    if (finish) finishes.push(route.request().postDataJSON());
    return route.fulfill({
      headers,
      json: finish
        ? { feedback: null, reason: "too_short" }
        : {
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
