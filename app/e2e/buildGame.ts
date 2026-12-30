// Playing Build the sentence in a browser: the sentence asked is told by its
// English, and its right order by the made-up files the server has (e2e/games).

import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { GAMES } from "./papers";

interface Sentence {
  id: string;
  english: string;
  tiles: { hanzi: string; pinyin: string }[];
  orders: number[][];
  audio: string | null;
}
const SENTENCES = [1, 2, 3].flatMap(
  (level) =>
    JSON.parse(
      readFileSync(`${GAMES}/sentences/hsk${String(level)}.json`, "utf8"),
    ) as Sentence[],
);

export async function askedSentence(page: Page) {
  await expect(page.getByRole("group", { name: "Words" })).toBeVisible();
  for (const sentence of SENTENCES)
    if (await page.getByText(sentence.english, { exact: true }).isVisible())
      return sentence;
  throw new Error("no sentence on the page");
}

export const tapTile = (page: Page, group: string, hanzi: string) =>
  page
    .getByRole("group", { name: group })
    .getByRole("button", { name: hanzi, exact: true })
    .click();

// Where the words to tap begin, once the fonts on their way have arrived: a
// part of the Chinese one may come after the sentence, and changes the room.
export const wordsTop = (page: Page) =>
  page
    .getByRole("group", { name: "Words" })
    .evaluate(async (words: HTMLElement) => {
      await document.fonts.ready;
      return words.offsetTop;
    });

// Places every tile, in the recorded order or backwards, and asks for it to be
// checked.
export async function answer(page: Page, right = true) {
  const sentence = await askedSentence(page);
  const [main = []] = sentence.orders;
  // The words stay where they are, however long the answer grows.
  const before = await wordsTop(page);
  for (const i of right ? main : [...main].reverse()) {
    await tapTile(page, "Words", sentence.tiles[i]?.hanzi ?? "");
    expect(await wordsTop(page)).toBe(before);
  }
  await page.getByRole("button", { name: "Check" }).click();
  return sentence;
}

// Answers until the end of the round: all right but the first `wrong`.
export async function buildRound(page: Page, wrong = 0) {
  const done = page.getByRole("heading", { name: "Round done" });
  for (let i = 0; i < 20; i++) {
    await answer(page, i >= wrong);
    await page.getByRole("button", { name: "Next" }).click();
    if (await done.isVisible()) return i + 1;
  }
  throw new Error("the round did not end");
}
