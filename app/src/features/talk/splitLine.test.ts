// How a line of 小雅's is split (docs/talk-to-me.md §7.2).

import { expect, test } from "vitest";
import { splitLine, splitTurn } from "./splitLine";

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
  [
    "好！(Good!) 你喜欢喝茶吗？(Do you like tea?)",
    "好！你喜欢喝茶吗？",
    "Good! Do you like tea?",
  ],
  ["好(Good to hear)！你呢？", "好！你呢？", "Good to hear"],
  ["喝茶吗？(Tea?)。", "喝茶吗？", "Tea?"],
  ["喝茶吗(Tea?)？", "喝茶吗？", "Tea?"],
  ["唱歌（KTV）吗？(Karaoke?)", "唱歌（KTV）吗？", "Karaoke?"],
])("%s is its Chinese and its English", (line, zh, english) => {
  expect(splitLine(line)).toEqual({ zh, english });
});

test.each([
  "你好！",
  "可爱（真的）",
  "我们去唱歌（KTV）",
  "(Sorry, I did not catch that.)",
])("%s stays as it is", (line) => {
  expect(splitLine(line)).toEqual({ zh: line });
});

test("what the learner says is never split", () => {
  const zh = "好(sounds good)";
  expect(splitTurn({ speaker: "user", zh })).toEqual({ zh });
});
