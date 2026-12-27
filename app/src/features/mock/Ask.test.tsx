// The line over a question (docs/test-me.md §6).

import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, test } from "vitest";
import type { TestItem } from "../../lib/content-types";
import { Ask } from "./Ask";

afterEach(cleanup);

const shown = (level: number, type: TestItem["type"] = "listen_q_reply") => {
  cleanup();
  const { container } = render(<Ask numbers="3–4" type={type} level={level} />);
  const spelt = [...container.querySelectorAll("rt")].map(
    (one) => one.textContent,
  );
  container.querySelectorAll("rt").forEach((one) => {
    one.remove();
  });
  return { said: container.textContent, spelt: spelt.join(" ") };
};

test.each([
  ["listen_pic_choice", "听句子，选图片", "tīng jùzi xuǎn túpiàn"],
  ["listen_pic_match", "听对话，选图片", "tīng duìhuà xuǎn túpiàn"],
  ["listen_q_reply", "听问题，选回答", "tīng wèntí xuǎn huídá"],
  ["listen_text_choice", "听一听，选答案", "tīngyitīng xuǎn dá’àn"],
  ["read_pic_match", "看句子，选图片", "kàn jùzi xuǎn túpiàn"],
  ["read_reply_match", "选回答", "xuǎn huídá"],
  ["read_word_bank", "选词填空", "xuǎn cí tiánkòng"],
  ["read_star_mcq", "阅读，回答问题", "yuèdú huídá wèntí"],
  ["write_component", "选部件，补汉字", "xuǎn bùjiàn bǔ Hànzì"],
  ["write_char_pinyin", "看拼音，写汉字", "kàn pīnyīn xiě Hànzì"],
  ["write_photo_sentence", "看图，用词造句", "kàn tú yòng cí zàojù"],
] as const)("%s is said with its pinyin", (type, asked, pinyin) => {
  expect(shown(2, type)).toEqual({
    said: `第 3–4 题 · ${asked}`,
    spelt: `dì tí ${pinyin}`,
  });
});

test("HSK 1 has pinyin too, and HSK 3 none", () => {
  expect(shown(1).spelt).not.toBe("");
  expect(shown(3)).toEqual({ said: "第 3–4 题 · 听问题，选回答", spelt: "" });
});
