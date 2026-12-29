import { expect, test } from "vitest";
import { listFile, sentenceFiles, sentenceList, toneList } from "./gameFiles";

test("a game's file that is not there gives nothing to play", async () => {
  const none = listFile<string>({});
  expect(none.there).toBe(false);
  await expect(none.load()).resolves.toEqual([]);
});

test("the tone list is read", async () => {
  expect(toneList.there).toBe(true);
  const [first] = await toneList.load();
  expect(first).toHaveProperty("wordId");
});

test("sentences are read up to the learner's level, with the why lines", async () => {
  expect(sentenceList.there(1)).toBe(true);
  const { sentences, rules } = await sentenceList.load(2);
  expect(new Set(sentences.map((s) => s.level))).toEqual(new Set([1, 2]));
  expect(rules[0]).toHaveProperty("line");
});

test("without the why lines or a level's file there is no game", () => {
  const load = () => Promise.resolve([]);
  const lines = listFile({ "rules.json": load });
  expect(sentenceFiles({}, lines).there(3)).toBe(false);
  expect(sentenceFiles({ "hsk2.json": load }, lines).there(1)).toBe(false);
  expect(sentenceFiles({ "hsk2.json": load }, lines).there(2)).toBe(true);
  expect(sentenceFiles({ "other.json": load }, lines).there(3)).toBe(false);
  expect(sentenceFiles({ "hsk1.json": load }, listFile({})).there(1)).toBe(
    false,
  );
});
