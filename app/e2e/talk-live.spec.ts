// A talk in a real browser (docs/talk-to-me.md §4.2), with a stand-in for
// ElevenLabs' SDK and for the server.

import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { builtApp } from "./built";
import { fits } from "./fits";
import { signedIn } from "./learner";
import { doubleText } from "./text";

const button = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

// In place of the SDK's module as the development server serves it. 小雅 says
// her first line and the learner answers at length.
const SDK = `export const Conversation = {
  async startSession(options) {
    setTimeout(() => {
      options.onMessage({ role: "agent", message: options.overrides.agent.firstMessage });
      options.onMessage({ role: "user", message: "我今天很忙，上午去学校上课，下午跟朋友一起去商店买东西。" });
    });
    return {
      getId: () => "conv_1",
      setMicMuted() {},
      async endSession() {},
    };
  },
};`;

async function standIns(context: BrowserContext) {
  await signedIn(context);
  await context.route("**/.vite/deps/@elevenlabs_client.js*", (route) =>
    route.fulfill({ body: SDK, contentType: "text/javascript" }),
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
      await page.goto("/talk/live?topic=l2_route");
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
    await page.goto("/talk/live");
    await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
    await expect(page.getByRole("status")).toContainText("could not start");
    await expect(button(page, "Try again")).toHaveCount(0);
    expect(gone).toBeGreaterThan(0);
    expect(asked).toBe(0);
  });
});
