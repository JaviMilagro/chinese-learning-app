import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import characters from "../../../data/content/characters/hsk2.json";
import later from "../../../data/content/characters/hsk3.json";
import { load } from "./strokes";

const file = (char: string): unknown =>
  JSON.parse(
    readFileSync(
      `${import.meta.dirname}/../../../data/strokes/${char}.json`,
      "utf8",
    ),
  );

// docs/contracts/app.md, Offline start.
test("every handwriting character has the strokes of its file", async () => {
  const all = [...characters, ...later].map(({ char }) => char);
  expect(all).toHaveLength(250);
  for (const char of all) expect(await load(char), char).toEqual(file(char));
  expect(await load("爱")).toBe(await load("爱"));
});

test.each(["龘", "a", "", "constructor"])(
  "%j has none, and says so",
  async (char) => {
    await expect(load(char)).rejects.toThrow(`no stroke data for ${char}`);
  },
);
