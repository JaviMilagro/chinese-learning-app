// A missed question's name, and where it goes: docs/test-me.md §5.4. HSK 1 has
// no handwriting question yet, nor a word of a level below its own.

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { signIn } from "../../data/fake-supabase";
import { onboarded } from "../../data/test-shell";
import type { TestItem } from "../../lib/content-types";
import { headwordOf, useRouting } from "./missed";
import { shell } from "./testing";

const item = (
  destination: string,
  review: object,
  { level = 1, answer = {}, options = [] as object[] } = {},
) =>
  ({
    itemId: "made-up",
    level,
    answer,
    options,
    review: { destination, vocabWordId: null, targetChar: null, ...review },
  }) as unknown as TestItem;

test("a question is named by its card, character, order or right option", () => {
  expect(headwordOf(item("vocabulary", { vocabWordId: "站|zhàn@3" }))).toEqual({
    word: "站",
    pinyin: "zhàn",
  });
  expect(headwordOf(item("writing", { targetChar: "爱" }))).toEqual({
    word: "爱",
    pinyin: "",
  });
  expect(
    headwordOf(item("retest", {}, { answer: { correctOrder: ["我", "好"] } })),
  ).toEqual({ word: "我好", pinyin: "" });
  expect(
    headwordOf(
      item(
        "retest",
        {},
        {
          answer: { correctKey: "B" },
          options: [{ key: "B", word: "本", pinyin: "běn" }],
        },
      ),
    ),
  ).toEqual({ word: "本", pinyin: "běn" });
});

async function routing() {
  shell.server.profiles.set(shell.me, { ...onboarded(), hsk_level: 3 });
  await signIn(shell.client, shell.me);
  return renderHook(() => useRouting()).result;
}
const rows = () => [...shell.server.items(shell.me).values()];

test("a word of a lower level is saved at its card's level", async () => {
  const result = await routing();
  const word = item("vocabulary", { vocabWordId: "着|zhe" }, { level: 3 });
  await act(() => result.current.send([word]));
  await vi.waitFor(() => {
    expect(rows()).toMatchObject([{ item_key: "着|zhe", level: 2 }]);
  });
  await waitFor(() => {
    expect(result.current.sent(word)).toBe(true);
  });
});

test("a character goes to Writing, at its handwriting level", async () => {
  const result = await routing();
  const char = item("writing", { targetChar: "爱" }, { level: 3 });
  expect(result.current.sent(char)).toBe(false);
  await act(() => result.current.send([char]));
  await vi.waitFor(() => {
    expect(rows()).toMatchObject([
      {
        item_key: "爱",
        kind: "character",
        level: 2,
        source: "saved_from_test",
      },
    ]);
  });
  await waitFor(() => {
    expect(result.current.sent(char)).toBe(true);
  });
});
