// How a line of 小雅's is split (docs/talk-to-me.md §7.2).

import { expect, test } from "vitest";
import { splitLine } from "./splitLine";

test.each([
  ["你好！(Hi!)", "你好！", "Hi!"],
  ["你好！ （Hi!） ", "你好！", "Hi!"],
  ["很高兴！(Nice to meet you, 王丽!)", "很高兴！", "Nice to meet you, 王丽!"],
  [
    "喝茶吗？(Do you like (green) tea?)",
    "喝茶吗？",
    "Do you like (green) tea?",
  ],
  ["你好！(Hi! Are", "你好！", "Hi! Are"],
  [
    "可爱（真的）。好吗？(Really cute?)",
    "可爱（真的）。好吗？",
    "Really cute?",
  ],
])("%s is its Chinese and its English", (line, zh, english) => {
  expect(splitLine(line)).toEqual({ zh, english });
});

test.each([
  "你好！",
  "可爱（真的）",
  "我们去唱歌（KTV）",
  "你好！(Hi!) 你呢？",
  "(Sorry, I did not catch that.)",
])("%s stays as it is", (line) => {
  expect(splitLine(line)).toEqual({ zh: line });
});
