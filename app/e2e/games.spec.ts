// The Vocabulary games in a real browser (docs/vocabulary.md 5.7).

import { expect, test } from "@playwright/test";
import {
  answer,
  askedSentence,
  buildRound,
  tapTile,
  wordsTop,
} from "./buildGame";
import { fits } from "./fits";
import { atLevel3, signedIn } from "./learner";
import {
  askedWord,
  heard,
  listen,
  next,
  pickTone,
  playRound,
} from "./toneGame";

const PARTNERS: Record<string, number> = {
  "买|mǎi": 4,
  "卖|mài": 3,
  "学|xué": 3,
  "雪|xuě": 2,
  "十|shí": 4,
  "是|shì": 2,
};

test.beforeEach(async ({ context, page }) => {
  await signedIn(context);
  await listen(page);
});

// Every width from 320 px up (docs/contracts/app.md, Building a section).
for (const width of [390, 320])
  test(`from Today to a whole round of Tones, ${String(width)} wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/vocabulary");
    await page
      .getByRole("link", { name: "Games Sentences · Tones · Bubbles · Pairs" })
      .click();
    await fits(page);
    await page.getByRole("link", { name: /^Tones/ }).click();
    await expect(page.getByText("TONES · HSK 2")).toBeVisible();
    await fits(page);
    // Ten words, and the missed one once more.
    expect(await playRound(page, 1)).toBe(11);
    await expect(page.getByRole("listitem")).toHaveCount(10);
    await fits(page);
    await page.getByRole("button", { name: "Play again" }).click();
    await expect(
      page.getByRole("group", { name: "Your answer" }),
    ).toBeVisible();
    await fits(page);
  });

// The second clip starts with no tap of its own, or the screen offers one.
test("a miss with a partner plays two clips one after the other", async ({
  page,
}) => {
  await page.goto("/vocabulary/games/tones");
  let word = await askedWord(page);
  while (!(word.id in PARTNERS)) {
    for (const tone of word.tones) await pickTone(page, tone);
    await next(page);
    word = await askedWord(page);
  }
  // The question's own clip has had its say.
  await expect
    .poll(async () => (await heard(page)).at(-1)?.event)
    .toBe("ended");
  const before = (await heard(page)).length;
  await pickTone(page, PARTNERS[word.id] ?? 0);
  await expect(page.getByRole("button", { name: "Hear both" })).toBeVisible();
  await fits(page);
  const since = async () => (await heard(page)).slice(before);
  await expect
    .poll(async () => (await since()).filter((h) => h.event === "ended").length)
    .toBe(2);
  const [first, , second] = await since();
  expect(second?.src).not.toBe(first?.src);
  expect(second?.taps).toBe(first?.taps);
});

for (const width of [390, 320])
  test(`a whole round of Build the sentence, ${String(width)} wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 640 });
    await page.goto("/vocabulary/games");
    await page.getByRole("link", { name: /^Build the sentence/ }).click();
    await expect(page.getByText("BUILD · HSK 2")).toBeVisible();
    await fits(page);
    const sentence = await askedSentence(page);
    const [first] = sentence.tiles;
    await tapTile(page, "Words", first?.hanzi ?? "");
    // The tile's place shows neither its characters nor its pinyin.
    const words = page.getByRole("group", { name: "Words" });
    await expect(words.getByText(first?.hanzi ?? "")).toBeHidden();
    await expect(words.getByText(first?.pinyin ?? "")).toBeHidden();
    // Check is at the foot, in view.
    await expect(page.getByRole("button", { name: "Check" })).toBeInViewport();
    await tapTile(page, "Your sentence", first?.hanzi ?? "");
    await answer(page);
    await expect(page.getByText("✓ Correct")).toBeVisible();
    await expect(page.getByRole("button", { name: "Next" })).toBeInViewport();
    await fits(page);
    await page.getByRole("button", { name: "Next" }).click();
    // Nine more, and the missed one once more.
    expect(await buildRound(page, 1)).toBe(10);
    await expect(page.getByRole("listitem")).toHaveCount(10);
    await fits(page);
  });

// The made-up sentence with long tiles: three rows at 390 px, four at 320 px.
const LONG = "hsk3-s-004";

test("the words stay where they are under a long sentence, and after the phone is turned", async ({
  context,
  page,
}) => {
  await atLevel3(context);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/vocabulary/games/sentences");
  let sentence = await askedSentence(page);
  while (sentence.id !== LONG) {
    await answer(page);
    await page.getByRole("button", { name: "Next" }).click();
    sentence = await askedSentence(page);
  }
  const place = async (tiles: typeof sentence.tiles) => {
    const top = await wordsTop(page);
    for (const tile of tiles) {
      await tapTile(page, "Words", tile.hanzi);
      expect(await wordsTop(page)).toBe(top);
    }
  };
  await place(sentence.tiles);
  for (const tile of [...sentence.tiles].reverse())
    await tapTile(page, "Your sentence", tile.hanzi);
  // Narrower, in the middle of the question: the box takes its new room.
  const height = () =>
    page
      .getByRole("group", { name: "Your sentence" })
      .evaluate(async (box: HTMLElement) => {
        await document.fonts.ready;
        return box.offsetHeight;
      });
  const before = await height();
  await page.setViewportSize({ width: 320, height: 844 });
  // A whole row more, not a pixel of rounding.
  await expect.poll(height).toBeGreaterThan(before + 20);
  await place(sentence.tiles);
  await fits(page);
});

test("a right order is heard without a tap of its own", async ({ page }) => {
  await page.goto("/vocabulary/games/sentences");
  let sentence = await askedSentence(page);
  while (!sentence.audio) {
    await answer(page);
    await page.getByRole("button", { name: "Next" }).click();
    sentence = await askedSentence(page);
  }
  await answer(page);
  await expect
    .poll(async () =>
      (await heard(page)).some(
        (h) => h.src === sentence.audio && h.event === "ended",
      ),
    )
    .toBe(true);
  await expect(page.getByRole("button", { name: /^Listen/ })).toBeVisible();
});

// The connection says it is there, and no clip arrives.
test("a word that cannot be heard is not answered, and can be passed over", async ({
  page,
}) => {
  await page.route("**/audio/**", (route) => route.abort());
  await page.goto("/vocabulary/games/tones");
  await expect(
    page.getByRole("button", { name: "Play (could not play)" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /^Tone 1,/ })).toBeDisabled();
  await fits(page);
  const skip = page.getByRole("button", { name: "Skip this word" });
  for (let i = 0; i < 10; i++) await skip.click();
  await expect(page.getByText("Connect once to get the sounds.")).toBeVisible();
});

// Low enough that a tone button comes up under "Next".
test("a double tap on Next answers nothing", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 548 });
  await page.goto("/vocabulary/games/tones");
  const word = await askedWord(page);
  for (const tone of word.tones) await pickTone(page, tone);
  const next = page.getByRole("button", { name: "Next" });
  await next.scrollIntoViewIfNeeded();
  const box = await next.boundingBox();
  if (!box) throw new Error("no Next");
  await page.mouse.dblclick(box.x + box.width / 4, box.y + box.height / 2);
  await expect(page.getByRole("progressbar")).toHaveAttribute("value", "2");
  await expect(page.getByRole("group", { name: "Tones" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("");
});
