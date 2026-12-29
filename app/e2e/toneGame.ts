// Playing the Tones game in a browser: which word is asked is told by the clip
// that sounds, and its tones by the made-up list the server has (e2e/games).

import { expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { GAMES } from "./papers";

const json = (path: string): unknown => JSON.parse(readFileSync(path, "utf8"));
const LIST = json(`${GAMES}/tones.json`) as {
  wordId: string;
  tones: number[];
}[];
const CARDS = [1, 2].flatMap(
  (level) =>
    json(`../data/content/words/hsk${String(level)}.json`) as {
      id: string;
      audio: { word: string };
    }[],
);

export interface Heard {
  // The clip, by its path, and what became of it.
  src: string;
  event: "playing" | "ended" | "refused";
  // How many taps there had been.
  taps: number;
}

declare global {
  interface Window {
    heard: Heard[];
    taps: number;
  }
}

// Notes every clip the page asks for, before the app runs.
export const listen = (page: Page) =>
  page.addInitScript(() => {
    window.heard = [];
    window.taps = 0;
    addEventListener("click", () => window.taps++, true);
    // The same words in the same order in every run.
    let seed = 7;
    Math.random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
    // eslint-disable-next-line @typescript-eslint/unbound-method -- called with its own element below
    const play = HTMLMediaElement.prototype.play;
    const watched = new WeakSet<HTMLMediaElement>();
    HTMLMediaElement.prototype.play = async function () {
      const note = (event: Heard["event"]) => {
        const src = new URL(this.src).pathname.replace("/audio/", "");
        window.heard.push({ src, event, taps: window.taps });
      };
      if (!watched.has(this)) {
        watched.add(this);
        let over = "";
        this.addEventListener("playing", () => {
          over = "";
          note("playing");
        });
        // The next clip may take the element before "ended" is sent, so the
        // last "timeupdate", with the clip over, tells it too.
        for (const event of ["timeupdate", "ended"])
          this.addEventListener(event, () => {
            if (!this.ended || over === this.src) return;
            over = this.src;
            note("ended");
          });
      }
      try {
        await play.call(this);
      } catch (error) {
        note("refused");
        throw error;
      }
    };
  });

export const heard = (page: Page) => page.evaluate(() => window.heard);

export async function askedWord(page: Page) {
  await expect(page.getByRole("group", { name: "Tones" })).toBeVisible();
  let found: { id: string; tones: number[] } | undefined;
  await expect
    .poll(async () => {
      // The new word's clip, not the one before it: nothing was tapped since.
      const src = await page.evaluate(() => {
        const last = window.heard.at(-1);
        return last?.taps === window.taps ? last.src : undefined;
      });
      const card = CARDS.find((c) => c.audio.word === src);
      found = LIST.map((e) => ({ id: e.wordId, tones: e.tones })).find(
        (e) => e.id === card?.id,
      );
      return found !== undefined;
    })
    .toBe(true);
  return found as unknown as { id: string; tones: number[] };
}

export const pickTone = (page: Page, tone: number) =>
  page
    .getByRole("button", { name: new RegExp(`^Tone ${String(tone)},`) })
    .click();

export const next = (page: Page) =>
  page.getByRole("button", { name: "Next" }).click();

// Answers until the end of the round: all right but the first `wrong`.
export async function playRound(page: Page, wrong = 0) {
  const done = page.getByRole("heading", { name: "Round done" });
  for (let i = 0; i < 20; i++) {
    const { tones } = await askedWord(page);
    for (const tone of tones)
      await pickTone(page, i < wrong ? (tone % 4) + 1 : tone);
    await next(page);
    if (await done.isVisible()) return i + 1;
  }
  throw new Error("the round did not end");
}
