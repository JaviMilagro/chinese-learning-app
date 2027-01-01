// A whole short practice of HSK Speaking in a real browser, with a made-up
// microphone and a clock that can be moved (docs/test-me-speaking.md §1, §2).

import { expect, test, type Locator, type Page } from "@playwright/test";
import { fits } from "./fits";
import { asleep, saysWaking, WAKING } from "./sleeping";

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

const press = (page: Page, name: string) =>
  page.getByRole("button", { name }).click();
const status = (page: Page) => page.locator("p[role=status]");
// Which part of three is heard, and the header names it.
const onPart = async (page: Page, part: number, name: string) => {
  await expect(page.getByText(`Part ${String(part)} of 3`)).toBeAttached();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
};

// Records for a moment of real time: the recorder's own clock cannot be moved.
const speak = async (page: Page) => {
  await expect(status(page)).toHaveText("Recording");
  await page.waitForTimeout(1200);
};

// The answer is over. A recording without one of the made-up microphone's
// beeps is rightly called quiet, and is sent all the same.
const sent = async (page: Page) => {
  const quiet = page.getByRole("button", { name: "Send it anyway" });
  const trouble = page.getByRole("alert");
  await expect(
    status(page).filter({ hasText: "Answer sent" }).or(trouble),
  ).toBeVisible();
  if (await quiet.isVisible()) await quiet.click();
};

// Where the lines of an element break: the character on each side.
const breaks = (of: Locator) =>
  of.evaluate((element) => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const read: { char: string; top: number }[] = [];
    for (let node = walker.nextNode(); node; node = walker.nextNode())
      // One to a UTF-16 unit, as a Range counts: these are all one each.
      for (const [at, char] of (node.textContent ?? "")
        .split(/(?:)/)
        .entries()) {
        range.setStart(node, at);
        range.setEnd(node, at + 1);
        read.push({ char, top: Math.round(range.getBoundingClientRect().top) });
      }
    return read.flatMap(({ char, top }, at) => {
      const next = read[at + 1];
      // A line lower: the boxes of one line may differ by a pixel.
      return next && next.top - top > 5 ? [char + next.char] : [];
    });
  });

const start = async (page: Page, width: number) => {
  await page.setViewportSize({ width, height: 844 });
  await page.clock.install();
  await page.goto("/e2e/speaking/index.html");
  await expect(
    page.getByText("Reloading the page loses this practice."),
  ).toBeVisible();
  await fits(page);
  await press(page, "Start");
};

for (const width of [390, 320]) {
  test(`three parts in a row, then the feedback, ${String(width)} px`, async ({
    page,
  }, info) => {
    await start(page, width);
    await onPart(page, 1, "Listen & repeat");
    await fits(page);
    await page.screenshot({ path: info.outputPath("part1.png") });

    // The harness fails the first sending: that sentence is skipped.
    await press(page, "Play sentence");
    await speak(page);
    await press(page, "Done");
    await sent(page);
    await expect(page.getByText("Your answer was not sent.")).toBeVisible();
    await press(page, "Skip this sentence");
    await press(page, "Play sentence");
    await speak(page);
    await press(page, "Done");
    await sent(page);
    await press(page, "Finish part 1");

    await onPart(page, 2, "Describe a picture");
    // The Chinese breaks where it is punctuated, never inside a clause.
    const asked = page.getByText("请看这张照片，说一说你看到了什么。");
    expect(await breaks(asked)).toEqual(["，说"]);
    // With doubled text a clause no longer fits a line, and may break, but no
    // line starts with a comma.
    const twice = await page.addStyleTag({
      content: "html { font-size: 200% }",
    });
    const large = await breaks(asked);
    expect(large).toContain("，说");
    expect(large.filter((pair) => /.[，。？！]/.test(pair))).toEqual([]);
    await fits(page);
    await twice.evaluate((style) => {
      (style as Element).remove();
    });
    await press(page, "Start recording");
    await speak(page);
    await press(page, "Done");
    await sent(page);
    await press(page, "Finish part 2");

    await onPart(page, 3, "Answer questions");
    await fits(page);
    await page.screenshot({ path: info.outputPath("part3.png") });
    // Three minutes to prepare, and the answer begins with no tap.
    await page.clock.fastForward("03:00");
    await speak(page);
    await page.clock.fastForward("01:30");
    await sent(page);
    await press(page, "Finish part 3");
    await expect(
      page.getByText("Feedback on hsk3-1/S1/2 hsk3-1/S2/1 hsk3-1/S3/1"),
    ).toBeVisible();
  });

  test(`the browser's Back asks once, ${String(width)} px`, async ({
    page,
  }, info) => {
    await start(page, width);
    await page.goBack();
    const asked = page.getByRole("dialog", { name: "Leave this practice?" });
    await expect(asked).toBeVisible();
    await fits(page);
    await page.screenshot({ path: info.outputPath("leave.png") });
    await press(page, "Cancel");
    await onPart(page, 1, "Listen & repeat");
    // Back with the question open leaves.
    await page.goBack();
    await expect(asked).toBeVisible();
    await page.goBack();
    await expect(page.getByText("Left")).toBeVisible();
  });
}

test("a practice does not begin until a server that sleeps has answered", async ({
  page,
  context,
}) => {
  const wake = await asleep(context, ["speaking"]);
  await page.goto("/e2e/speaking/index.html");
  await saysWaking(page, "speaking-start");
  await expect(page.getByRole("button", { name: "Start" })).toBeHidden();
  wake();
  await expect(page.getByRole("button", { name: "Start" })).toBeVisible();
  await expect(page.getByText(WAKING)).toBeHidden();
});
