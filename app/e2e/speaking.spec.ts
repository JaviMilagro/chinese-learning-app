// Part 1 of HSK Speaking in a real browser, which records from a made-up
// microphone (docs/test-me-speaking.md §3.1).

import { expect, test, type Page } from "@playwright/test";
import { fits } from "./fits";
import type { Sent } from "./speaking/main";
import { doubleText } from "./text";

// The screen waits for a server that has not answered (data/wake.ts).
test.beforeEach(({ context }) =>
  context.route("https://api.test/health", (route) =>
    route.fulfill({
      json: { ok: true, open: ["speaking"] },
      headers: { "access-control-allow-origin": "*" },
    }),
  ),
);

test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: [
      "--use-fake-device-for-media-stream",
      "--use-fake-ui-for-media-stream",
    ],
  },
});

const sent = (page: Page) =>
  page.evaluate(() => (window as unknown as { sent: Sent[] }).sent);

// Nothing leaves the screen and no word is broken, narrow and with large text.
const fitsBoth = async (page: Page) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await fits(page);
  }
};

// The made-up microphone beeps briefly once a second. A recording with no beep
// in it is rightly called quiet, and is sent only on a tap.
const notSent = async (page: Page) => {
  const quiet = page.getByRole("button", { name: "Send it anyway" });
  const again = page.getByRole("button", { name: "Send again" });
  await expect(quiet.or(again)).toBeVisible();
  if (await quiet.isVisible()) await quiet.click();
  await expect(page.getByText("Your answer was not sent.")).toBeVisible();
};

test("a sentence is heard, recorded and sent as text", async ({
  page,
}, info) => {
  await page.goto("/e2e/speaking/index.html?part=1");
  const shot = (name: string) =>
    page.screenshot({ path: info.outputPath(name) });
  await fitsBoth(page);
  await shot("ready.png");

  await page.getByRole("button", { name: "Play sentence" }).click();
  const status = page.locator("p[role=status]");
  await expect(status).toHaveText("Recording");
  // The level moves: the recording is measured.
  await page.waitForFunction(
    () => (document.querySelector("meter")?.value ?? 0) > 0,
  );
  await fitsBoth(page);
  await shot("recording.png");
  await expect(page.getByRole("button", { name: "Done" })).toBeFocused();
  // Under half a second would be no answer.
  await expect(page.getByRole("timer")).not.toHaveText("0:10");
  await page.getByRole("button", { name: "Done" }).click();

  await notSent(page);
  await fitsBoth(page);
  await shot("not-sent.png");
  await page.getByRole("button", { name: "Send again" }).click();
  await expect(status).toHaveText("Answer sent");

  const [first, again] = await sent(page);
  expect(first?.size).toBeGreaterThan(0);
  expect(first?.type).toContain("audio/webm");
  expect(again).toEqual(first);

  await page.getByRole("button", { name: "Next sentence" }).click();
  await expect(status).toHaveText("Sentence 2 of 8");
  await expect(status).toBeFocused();
});

test("a microphone taken away while the sentence plays leaves the screen", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const media = navigator.mediaDevices;
    const ask = media.getUserMedia.bind(media);
    media.getUserMedia = async (constraints) => {
      const stream = await ask(constraints);
      Object.assign(window, { stream });
      return stream;
    };
  });
  await page.goto("/e2e/speaking/index.html?part=1");
  await page.getByRole("button", { name: "Play sentence" }).click();
  await expect(page.locator("p[role=status]")).toHaveText("Listen");
  // As an unplugged device leaves it: ended, and no event.
  await page.evaluate(() => {
    (window as unknown as { stream: MediaStream }).stream
      .getTracks()
      .forEach((track) => {
        track.stop();
      });
  });
  await expect(page.getByRole("alert")).toHaveText("The microphone stopped.");
  await expect(page.getByRole("alert")).toBeFocused();
  await page.getByRole("button", { name: "Record again" }).click();
  await expect(page.locator("p[role=status]")).toHaveText("Recording");
});

test("with doubled text at 320 px no word is broken while it records", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/e2e/speaking/index.html?part=1");
  await page.getByRole("button", { name: "Play sentence" }).click();
  await expect(page.locator("p[role=status]")).toHaveText("Recording");
  await doubleText(page);
  await fits(page);
  await page.screenshot({ path: info.outputPath("large.png") });
});

// The button to press next, on a 390 x 844 phone without scrolling.
const inView = async (page: Page, name: string) => {
  await expect(page.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
};

test("a picture is described and sent as text", async ({ page }, info) => {
  await page.goto("/e2e/speaking/index.html?part=2");
  // Loading has a status too: the card's own comes first.
  const status = page.locator("p[role=status]").first();
  await expect(page.getByRole("img")).toBeVisible();
  await inView(page, "Start recording");
  await fitsBoth(page);
  await page.screenshot({ path: info.outputPath("picture.png") });
  await page.getByRole("button", { name: "Start recording" }).click();
  await expect(status).toHaveText("Recording");
  await inView(page, "Done");
  await page.screenshot({ path: info.outputPath("picture-recording.png") });
  await expect(page.getByRole("timer")).not.toHaveText("0:15");
  await page.getByRole("button", { name: "Done" }).click();
  // The harness fails the first sending of a page.
  await notSent(page);
  await page.getByRole("button", { name: "Send again" }).click();
  await page.getByRole("button", { name: "Next picture" }).click();
  await expect(status).toHaveText("Picture 2 of 2");
});

test("a sentence the browser will not start is said so", async ({ page }) => {
  await page.addInitScript(() => {
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with the element as `this`, below
    const play = HTMLMediaElement.prototype.play;
    let refused = false;
    HTMLMediaElement.prototype.play = function () {
      if (refused) return play.call(this);
      refused = true;
      return Promise.reject(new DOMException("", "NotAllowedError"));
    };
  });
  await page.goto("/e2e/speaking/index.html?part=1");
  await page.getByRole("button", { name: "Play sentence" }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "The sentence could not be played.",
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator("p[role=status]")).toHaveText("Recording");
});

test("a picture that never comes can be asked for again", async ({ page }) => {
  await page.clock.install();
  let asked = 0;
  await page.route("**/images/writing/task-01.webp*", (route) => {
    asked++;
    // The first is never answered.
    if (asked > 1) return route.continue();
  });
  await page.goto("/e2e/speaking/index.html?part=2", {
    waitUntil: "domcontentloaded",
  });
  await expect(page.getByText("Loading…")).toBeVisible();
  await page.clock.fastForward(10_000);
  await expect(page.getByRole("alert")).toHaveText(
    "The picture is taking a long time.",
  );
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(
    page.getByRole("button", { name: "Start recording" }),
  ).toBeVisible();
  expect(asked).toBe(2);
});

test("a question is prepared with notes and answered", async ({
  page,
}, info) => {
  await page.goto("/e2e/speaking/index.html?part=3");
  await expect(page.getByRole("timer")).toHaveText(/3:00|2:5\d/);
  await page.getByRole("textbox").fill("春天 天气 公园");
  await inView(page, "Start answer");
  await fitsBoth(page);
  await page.screenshot({ path: info.outputPath("prepare.png") });
  await page.getByRole("button", { name: "Start answer" }).click();
  await expect(page.locator("p[role=status]")).toHaveText("Recording");
  await expect(page.getByRole("timer")).toHaveCount(1);
  await expect(page.getByRole("textbox")).toHaveValue("春天 天气 公园");
  await inView(page, "Done");
  await fitsBoth(page);
  await page.screenshot({ path: info.outputPath("answer.png") });
  await doubleText(page);
  await fits(page);
});

// docs/test-me-speaking.md: the header names the part, and a bar in three
// steps stands under it.
test("with doubled text the part's name breaks no word, over its bar", async ({
  page,
}) => {
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/e2e/speaking/index.html");
    await page.getByRole("button", { name: "Start" }).click();
    const name = page.getByRole("heading", { level: 1 });
    await expect(name).toHaveText("Listen & repeat");
    await doubleText(page);
    await fits(page);
    const broken = await name.evaluate((heading) => {
      const node = heading.firstChild as Text;
      return Array.from(node.data.matchAll(/\p{Script=Latin}+/gu)).flatMap(
        (word) => {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          return range.getClientRects().length > 1 ? [word[0]] : [];
        },
      );
    });
    expect(broken).toEqual([]);
    // Three steps side by side, the first one reached.
    const steps = await page
      .getByText("Part 1 of 3")
      .locator("..")
      .locator("[aria-hidden]")
      .evaluateAll((all) =>
        all.map((step) => {
          const box = step.getBoundingClientRect();
          return {
            top: Math.round(box.top),
            seen: box.width > 40 && box.height >= 6,
            colour: getComputedStyle(step).backgroundColor,
          };
        }),
      );
    expect(steps).toHaveLength(3);
    expect(new Set(steps.map(({ top }) => top)).size).toBe(1);
    expect(steps.every(({ seen }) => seen)).toBe(true);
    expect(steps[0]?.colour).not.toBe(steps[1]?.colour);
    expect(steps[1]?.colour).toBe(steps[2]?.colour);
  }
});

test("in forced colours the steps are still seen, the reached one filled", async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: "active" });
  await page.goto("/e2e/speaking/index.html");
  await page.getByRole("button", { name: "Start" }).click();
  const steps = await page
    .getByText("Part 1 of 3")
    .locator("..")
    .locator("[aria-hidden]")
    .evaluateAll((all) =>
      all.map((step) => {
        const style = getComputedStyle(step);
        return {
          edge: `${style.borderTopWidth} ${style.borderTopStyle}`,
          fill: style.backgroundColor,
        };
      }),
    );
  expect(steps.map(({ edge }) => edge)).toEqual(Array(3).fill("1px solid"));
  expect(steps[0]?.fill).not.toBe(steps[1]?.fill);
  expect(steps[1]?.fill).toBe(steps[2]?.fill);
});
