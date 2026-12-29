import { expect, test } from "vitest";
import { listFile, toneList } from "./gameFiles";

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
