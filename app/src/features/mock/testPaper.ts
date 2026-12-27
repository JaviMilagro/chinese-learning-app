// A small test paper in the shape of shared/schemas/exam.schema.json, for the
// tests of this section. It is not an exam to sit.

import type {
  ExamAudio,
  MockForm,
  MockStimulus,
  TestItem,
} from "../../lib/content-types";

export const audio = (path: string, gap = 6): ExamAudio => ({
  path,
  script: "你好。",
  introScript: null,
  playCount: 2,
  pauseBetweenPlaysSec: gap,
  durationSec: 2,
  voices: [],
});

export function item(
  part: string,
  number: number,
  type: TestItem["type"],
  more: Partial<TestItem> = {},
): TestItem {
  const letter = part[0];
  return {
    itemId: `hsk3-full-1/${part}/${String(number)}`,
    stimulusId: null,
    itemNumber: number,
    level: 3,
    mode: "mock",
    section:
      letter === "L" ? "listening" : letter === "R" ? "reading" : "writing",
    part,
    type,
    grammarId: null,
    showPinyin: "none",
    prompt: {
      hanzi: null,
      tokensWithPinyin: null,
      gapPinyin: null,
      givenWord: null,
      image: null,
      minChars: null,
    },
    options: [],
    answer: {
      correctKey: "A",
      correctOrder: null,
      targetChar: null,
      strokeDataRef: null,
    },
    review: {
      destination: "retest",
      vocabWordId: null,
      targetChar: null,
      grammarId: null,
      transcriptPinyin: null,
      oneLineExplanation: null,
    },
    ...more,
  };
}

const stimulus = (
  id: string,
  kind: MockStimulus["kind"],
  more: Partial<MockStimulus> = {},
): MockStimulus => ({
  stimulusId: `hsk3-full-1/${id}`,
  level: 3,
  section: id.startsWith("L") ? "listening" : "reading",
  part: id.slice(0, 2),
  kind,
  audio: null,
  passage: null,
  bank: null,
  mediaAssets: [],
  ...more,
});

// Listening: a picture matching and a dialogue with its question. Reading: a
// word bank of two items. Writing: a character and a sentence.
export const testForm: MockForm = {
  formId: "hsk3-full-1",
  level: 3,
  length: "full",
  stimuli: [
    stimulus("L1/s1", "bank_pictures", {
      bank: [{ letter: "A", image: "mock/a.webp", isSpare: false }],
    }),
    stimulus("L2/s1", "audio_dialogue", { audio: audio("mock/talk.mp4", 7) }),
    stimulus("R2/s1", "bank_words"),
  ],
  items: [
    item("L1", 1, "listen_pic_match", {
      stimulusId: "hsk3-full-1/L1/s1",
      audio: audio("mock/pic.mp4"),
    }),
    item("L2", 1, "listen_text_choice", {
      stimulusId: "hsk3-full-1/L2/s1",
      audio: audio("mock/question.mp4"),
    }),
    item("R2", 1, "read_word_bank", { stimulusId: "hsk3-full-1/R2/s1" }),
    item("R2", 2, "read_word_bank", { stimulusId: "hsk3-full-1/R2/s1" }),
    item("W1", 1, "write_char_pinyin"),
    item("W2", 1, "write_photo_sentence"),
  ],
};
