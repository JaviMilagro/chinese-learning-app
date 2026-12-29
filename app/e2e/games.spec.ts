// The Vocabulary games in a real browser (docs/vocabulary.md 5.7).

import { expect, test } from "@playwright/test";
import { fits } from "./fits";
import { signedIn } from "./learner";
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
    await page.getByRole("link", { name: "Games Tones" }).click();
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
