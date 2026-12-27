// docs/test-me.md §5.2, showPinyin: the pinyin and the gap.

import { render } from "@testing-library/react";
import { expect, test } from "vitest";
import { Sentence } from "./Sentence";

const tokens = [
  { hanzi: "我", pinyin: "wǒ" },
  { hanzi: "____", pinyin: null },
];
const line = (more: object) =>
  render(<Sentence hanzi="我____" tokens={tokens} pinyin={false} {...more} />)
    .container.textContent;

test("pinyin stands above the words only where asked for", () => {
  expect(line({})).toBe("我gap");
  expect(line({ pinyin: true })).toBe("我wǒgap");
});

test("the gap takes its word, or the pinyin printed over it", () => {
  expect(line({ filled: { word: "好", pinyin: null } })).toBe("我好");
  expect(line({ gapPinyin: "hǎo" })).toBe("我gaphǎo");
});

test("without tokens the sentence is cut at its gap", () => {
  expect(line({ tokens: null })).toBe("我gap");
});

test.each([
  ["the filled word's", {}, "shū"],
  ["the printed one, over the filled word's", { gapPinyin: "hǎo" }, "hǎo"],
])("with pinyin on, the gap shows %s pinyin", (_, more, shown) => {
  const { container } = render(
    <Sentence
      hanzi="我____"
      tokens={tokens}
      pinyin
      filled={{ word: "书", pinyin: "shū" }}
      {...more}
    />,
  );
  const over = container.querySelectorAll("ruby rt");
  expect([...over].map((rt) => rt.textContent)).toEqual(["wǒ", shown]);
  expect(over[1]?.getAttribute("lang")).toBe("zh-Latn");
});

test("an empty gap says it is one, unseen", () => {
  const { container } = render(
    <Sentence hanzi="我____" tokens={tokens} pinyin={false} />,
  );
  expect(container.querySelector("p span span")?.className).toContain("unseen");
});
