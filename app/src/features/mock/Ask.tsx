// The line over a question: its number and what is asked of it, in Chinese,
// with pinyin at HSK 1 and 2.

import type { TestItem } from "../../lib/content-types";
import { Sentence } from "../../ui/Sentence";

// Each word with its pinyin; punctuation alone has none.
const ASKS: Partial<Record<TestItem["type"], readonly string[]>> = {
  listen_pic_choice: ["听 tīng", "句子 jùzi", "，", "选 xuǎn", "图片 túpiàn"],
  listen_pic_match: ["听 tīng", "对话 duìhuà", "，", "选 xuǎn", "图片 túpiàn"],
  listen_q_reply: ["听 tīng", "问题 wèntí", "，", "选 xuǎn", "回答 huídá"],
  listen_text_choice: ["听一听 tīngyitīng", "，", "选 xuǎn", "答案 dá’àn"],
  read_pic_match: ["看 kàn", "句子 jùzi", "，", "选 xuǎn", "图片 túpiàn"],
  read_reply_match: ["选 xuǎn", "回答 huídá"],
  read_word_bank: ["选 xuǎn", "词 cí", "填空 tiánkòng"],
  read_star_mcq: ["阅读 yuèdú", "，", "回答 huídá", "问题 wèntí"],
  write_component: ["选 xuǎn", "部件 bùjiàn", "，", "补 bǔ", "汉字 Hànzì"],
  write_char_pinyin: ["看 kàn", "拼音 pīnyīn", "，", "写 xiě", "汉字 Hànzì"],
  write_photo_sentence: [
    "看 kàn",
    "图 tú",
    "，",
    "用 yòng",
    "词 cí",
    "造句 zàojù",
  ],
};

export function Ask({
  numbers,
  type,
  level,
}: {
  // One question's number, or "3–4".
  numbers: string;
  type: TestItem["type"];
  level: number;
}) {
  const words = [
    "第 dì",
    " ",
    numbers,
    " ",
    "题 tí",
    " · ",
    ...(ASKS[type] ?? []),
  ];
  const tokens = words.map((word) => {
    // A space alone, or with a dot, is not a word and its pinyin.
    const [hanzi = "", pinyin] = word.trim() ? word.trim().split(" ") : [word];
    return { hanzi: pinyin ? hanzi : word, pinyin: pinyin ?? null };
  });
  return (
    <Sentence
      inline
      hanzi={tokens.map((token) => token.hanzi).join("")}
      tokens={tokens}
      pinyin={level <= 2}
    />
  );
}
