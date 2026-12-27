// The line over a question: its number and what is asked of it, in Chinese,
// with pinyin at HSK 1 and 2.

import type { TestItem, Tokens } from "../../lib/content-types";
import { Sentence } from "../../ui/Sentence";

type Words = NonNullable<Tokens>;

const word = (hanzi: string, pinyin: string | null = null) => ({
  hanzi,
  pinyin,
});
const COMMA = word("，");
const CHOOSE = word("选", "xuǎn");
const LOOK = word("看", "kàn");
const HEAR = word("听", "tīng");
const PICTURE = word("图片", "túpiàn");
const SENTENCE = word("句子", "jùzi");
const REPLY = word("回答", "huídá");
const CHARACTER = word("汉字", "Hànzì");
const WORD = word("词", "cí");

const ASKS: Partial<Record<TestItem["type"], Words>> = {
  listen_pic_choice: [HEAR, SENTENCE, COMMA, CHOOSE, PICTURE],
  listen_pic_match: [HEAR, word("对话", "duìhuà"), COMMA, CHOOSE, PICTURE],
  listen_q_reply: [HEAR, word("问题", "wèntí"), COMMA, CHOOSE, REPLY],
  listen_text_choice: [
    word("听一听", "tīngyitīng"),
    COMMA,
    CHOOSE,
    word("答案", "dá’àn"),
  ],
  read_pic_match: [LOOK, SENTENCE, COMMA, CHOOSE, PICTURE],
  read_reply_match: [CHOOSE, REPLY],
  read_word_bank: [CHOOSE, WORD, word("填空", "tiánkòng")],
  read_star_mcq: [word("阅读", "yuèdú"), COMMA, REPLY, word("问题", "wèntí")],
  write_component: [
    CHOOSE,
    word("部件", "bùjiàn"),
    COMMA,
    word("补", "bǔ"),
    CHARACTER,
  ],
  write_char_pinyin: [
    LOOK,
    word("拼音", "pīnyīn"),
    COMMA,
    word("写", "xiě"),
    CHARACTER,
  ],
  write_photo_sentence: [
    LOOK,
    word("图", "tú"),
    COMMA,
    word("用", "yòng"),
    WORD,
    word("造句", "zàojù"),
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
  const tokens = [
    word("第", "dì"),
    word(" "),
    word(numbers),
    word(" "),
    word("题", "tí"),
    word(" · "),
    ...(ASKS[type] ?? []),
  ];
  return (
    <Sentence
      inline
      hanzi={tokens.map((token) => token.hanzi).join("")}
      tokens={tokens}
      pinyin={level <= 2}
    />
  );
}
