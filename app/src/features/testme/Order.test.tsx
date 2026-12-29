// Which taps on the tiles of a word order count (lib/once).

import { cleanup, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, expect, test } from "vitest";
import type { TestItem } from "../../lib/content-types";
import { fingerTap } from "../../lib/test-touch";
import { Order } from "./Order";

afterEach(cleanup);

const item = {
  showPinyin: "none",
  prompt: {
    tiles: ["我", "很", "好"].map((hanzi) => ({ hanzi, pinyin: "" })),
  },
  answer: { correctOrder: ["我", "很", "好"] },
} as unknown as TestItem;

function Sentence() {
  const [placed, setPlaced] = useState<readonly number[]>([]);
  return (
    <Order item={item} placed={placed} onPlace={setPlaced} answer={undefined} />
  );
}

const button = (name: string) => screen.getByRole("button", { name });
const placed = () =>
  screen
    .getByRole("group", { name: "Your sentence" })
    .textContent.replace(/\s/g, "");

test("a finger's taps are held back only where they may be a double tap", () => {
  render(<Sentence />);
  // Whatever stood here before the question, such as Next.
  fingerTap(document.body, 10_000);
  fingerTap(button("我"), 10_150);
  expect(screen.queryByRole("button", { name: "Remove 我" })).toBeNull();
  // Later tiles may be tapped quickly.
  fingerTap(button("我"), 10_600);
  fingerTap(button("很"), 10_750);
  expect(placed()).toBe("我很");
  // The next tile slides under the finger: one double tap removes one.
  fingerTap(button("Remove 我"), 11_200);
  fingerTap(button("Remove 很"), 11_350);
  expect(placed()).toBe("很");
  // The question has been touched, though the sentence is empty again.
  fingerTap(button("Remove 很"), 11_800);
  fingerTap(button("好"), 12_000);
  expect(placed()).toBe("好");
});
