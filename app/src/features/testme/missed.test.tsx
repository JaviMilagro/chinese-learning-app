// Where a missed question goes: docs/test-me.md §5.4. HSK 1 has
// no handwriting question yet, nor a word of a level below its own.

import { act, renderHook, waitFor } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { signIn } from "../../data/fake-supabase";
import { onboarded } from "../../data/test-shell";
import type { TestItem } from "../../lib/content-types";
import { useRouting } from "./missed";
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
