// Generated from shared/schemas/ by `npm run types`. Do not edit.

export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type CharacterFile = CharacterCard[];
/**
 * @minItems 1
 *
 * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
 * via the `definition` "tokens".
 */
export type Tokens =
  | {
      hanzi: string;
      /**
       * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
       * via the `definition` "nullableText".
       */
      pinyin: string | null;
    }[]
  | null;
export type GrammarIds = string[];
export type ClipFile = ClipDocument[];
/**
 * Word ids never offered as each other's wrong option
 */
export type SynonymGroups = string[][];
export type WordFile = WordCard[];
export type WritingSentenceFile = WritingSentenceTask[];

export interface ContentFiles {
  "characters.schema.json": CharacterFile;
  "exam-formats.schema.json": ExamFormats;
  "exam.schema.json": MockForm;
  "groups.schema.json": CharacterGroups;
  "listening-clips.schema.json": ClipFile;
  "quiz.schema.json": QuizFile;
  "speaking.schema.json": SpeakingSet;
  "synonyms.schema.json": SynonymGroups;
  "talk.schema.json": TalkFile;
  "test-items.schema.json": TestItemDefinitions;
  "words.schema.json": WordFile;
  "writing-sentences.schema.json": WritingSentenceFile;
}
export interface CharacterCard {
  char: string;
  pinyin: string;
  meaning: string;
  /**
   * handwriteLevel; HSK 1 and 2 share 2
   */
  level: 2 | 3;
  firstLevel: Level;
  exampleWord: {
    word: string;
    pinyin: string;
  };
  recall: {
    before: string;
    after: string;
    pinyinBefore: string;
    pinyinAfter: string;
    english: string;
  };
  audio: {
    /**
     * null when nothing is recorded
     */
    char: string | null;
    /**
     * null when nothing is recorded
     */
    sentence: string | null;
  };
}
export interface ExamFormats {
  /**
   * @minItems 7
   * @maxItems 7
   */
  levels: ExamFormat[];
}
/**
 * This interface was referenced by `ExamFormats`'s JSON-Schema
 * via the `definition` "examFormat".
 */
export interface ExamFormat {
  level: Level;
  listenPlays: 1 | 2;
  /**
   * Paper answer-sheet transfer; 0 when computer only
   */
  transferMin: number;
  computerOnly: boolean;
  pinyin: "all" | "gap_only" | "none";
  /**
   * null at HSK 7-9: five scores and a band, no total
   */
  maxScore: number | null;
  /**
   * null when there is no pass line
   */
  passScore: number | null;
  official: boolean;
  writingMinChars: {
    /**
     * Exam part code
     */
    part: string;
    minChars: number;
  }[];
  /**
   * @minItems 1
   */
  sections: ExamSection[];
  /**
   * null at HSK 7-9, where the sources give no per-part counts
   *
   * @minItems 1
   */
  miniSections: ExamSection[] | null;
  speaking: {
    /**
     * @minItems 3
     */
    parts: {
      name: string;
      items: number;
    }[];
    minutes: number;
  } | null;
}
/**
 * This interface was referenced by `ExamFormats`'s JSON-Schema
 * via the `definition` "section".
 */
export interface ExamSection {
  id: "L" | "R" | "W" | "T" | "S";
  minutes: number;
  /**
   * @minItems 1
   */
  parts: {
    /**
     * Exam part code
     */
    id: string;
    items: number;
  }[];
}
export interface MockForm {
  formId: string;
  level: Level;
  length: "full" | "mini";
  stimuli: MockStimulus[];
  /**
   * @minItems 1
   */
  items: TestItem[];
}
/**
 * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
 * via the `definition` "stimulus".
 */
export interface MockStimulus {
  /**
   * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
   * via the `definition` "stimulusId".
   */
  stimulusId: string;
  level: Level;
  /**
   * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
   * via the `definition` "section".
   */
  section: "listening" | "reading" | "writing";
  /**
   * Exam part code
   */
  part: string;
  kind:
    | "audio_sentence"
    | "audio_dialogue"
    | "audio_monologue"
    | "reading_passage"
    | "bank_pictures"
    | "bank_replies"
    | "bank_words";
  audio: ExamAudio | null;
  passage: {
    hanzi: string;
    tokensWithPinyin: Tokens;
  } | null;
  /**
   * @minItems 4
   * @maxItems 6
   */
  bank:
    | {
        letter: "A" | "B" | "C" | "D" | "E" | "F";
        word?: string;
        tokensWithPinyin?: Tokens;
        /**
         * Relative to assets/images/
         */
        image?: string;
        isSpare: boolean;
      }[]
    | null;
  mediaAssets: string[];
}
/**
 * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
 * via the `definition` "audio".
 */
export interface ExamAudio {
  /**
   * null when nothing is recorded
   */
  path: string | null;
  script: string;
  /**
   * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
   * via the `definition` "nullableText".
   */
  introScript: string | null;
  playCount: 1 | 2;
  pauseBetweenPlaysSec: number;
  durationSec: number | null;
  voices: string[];
}
/**
 * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
 * via the `definition` "item".
 */
export interface TestItem {
  /**
   * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
   * via the `definition` "itemId".
   */
  itemId: string;
  stimulusId: string | null;
  itemNumber: number;
  level: Level;
  mode: "quick_quiz" | "mock";
  /**
   * Quick Quiz only (docs/test-me.md 4.1)
   */
  skill?: "reading" | "pinyin" | "grammar" | "listening" | "chars";
  /**
   * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
   * via the `definition` "section".
   */
  section: "listening" | "reading" | "writing";
  /**
   * Exam part code
   */
  part: string;
  /**
   * Quick Quiz only: the exam part an exam-shaped question practises
   */
  examChip?: string;
  /**
   * docs/test-me.md 3.2; a type is added with its rules
   */
  type:
    | "listen_pic_choice"
    | "listen_pic_match"
    | "listen_q_reply"
    | "listen_text_choice"
    | "read_pic_match"
    | "read_reply_match"
    | "read_word_bank"
    | "read_star_mcq"
    | "read_connector_gap"
    | "write_component"
    | "write_char_pinyin"
    | "write_photo_sentence";
  grammarId: string | null;
  showPinyin: "all" | "gap_only" | "none";
  audio?: ExamAudio1;
  prompt: {
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    hanzi: string | null;
    tokensWithPinyin: Tokens;
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    gapPinyin: string | null;
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    givenWord: string | null;
    image: string | null;
    minChars: number | null;
  };
  options: {
    key: "A" | "B" | "C" | "D";
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    word: string | null;
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    pinyin: string | null;
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    meaning: string | null;
    /**
     * Relative to assets/images/
     */
    image?: string;
  }[];
  answer: {
    correctKey: "A" | "B" | "C" | "D" | "E" | "F" | null;
    correctOrder: string[] | null;
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    targetChar: string | null;
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    strokeDataRef: string | null;
  };
  review: {
    destination: "vocabulary" | "writing" | "retest";
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    vocabWordId: string | null;
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    targetChar: string | null;
    grammarId: string | null;
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    transcriptPinyin: string | null;
    /**
     * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
     * via the `definition` "nullableText".
     */
    oneLineExplanation: string | null;
  };
}
/**
 * The item's own recording: its dialogue (picture matching) or its spoken question
 */
export interface ExamAudio1 {
  /**
   * null when nothing is recorded
   */
  path: string | null;
  script: string;
  /**
   * This interface was referenced by `TestItemDefinitions`'s JSON-Schema
   * via the `definition` "nullableText".
   */
  introScript: string | null;
  playCount: 1 | 2;
  pauseBetweenPlaysSec: number;
  durationSec: number | null;
  voices: string[];
}
export interface CharacterGroups {
  components: ComponentGroup[];
  lookalikes: string[][];
}
export interface ComponentGroup {
  component: string;
  name: string;
  pinyin: string;
  /**
   * @minItems 1
   */
  chars: string[];
}
export interface ClipDocument {
  id: string;
  level: Level;
  type:
    "phrases" | "dialogue" | "monologue" | "interview" | "lecture" | "debate";
  /**
   * Part code only
   */
  examPart: string | null;
  topics: string[];
  grammarIds: GrammarIds;
  titleEn: string;
  titleZh: string;
  titlePinyin: string;
  speakerSummary: string;
  audio: {
    /**
     * Relative to assets/audio/
     */
    full: string;
    /**
     * Keyed by line id
     */
    lines: {
      /**
       * Relative to assets/audio/
       */
      [k: string]: string;
    };
  };
  /**
   * @minItems 1
   */
  lines: ClipLine[];
  /**
   * @minItems 1
   */
  questions: ClipQuestion[];
}
export interface ClipLine {
  id: number;
  speaker: "A" | "B" | "narrator";
  startSec: number;
  endSec: number;
  bars: number[];
  zh: string;
  pinyin: string;
  english: string;
}
export interface ClipQuestion {
  id: string;
  /**
   * Part code only
   */
  examPart: string | null;
  format:
    | "picture_choice"
    | "picture_match"
    | "spoken_mcq"
    | "tf_not_mentioned"
    | "short_answer"
    | "teaching_mcq";
  promptZh?: string;
  /**
   * Of promptZh; HSK 1-2 only
   */
  promptPinyin?: string;
  spoken?: {
    /**
     * Relative to assets/audio/
     */
    src: string;
    sec: number;
  };
  promptEn?: string;
  /**
   * @minItems 2
   */
  options: {
    text: string;
    pinyin?: string;
    /**
     * Relative to assets/images/
     */
    image?: string;
  }[];
  correct: number;
  evidenceLineIds: number[];
  /**
   * @minItems 2
   * @maxItems 2
   */
  evidenceRange: number[] | null;
  evidenceQuotePy: string | null;
  grammarIds: GrammarIds;
  grammarSummary: string;
  explanation: string;
}
export interface QuizFile {
  stimuli: MockStimulus[];
  /**
   * @minItems 1
   */
  items: TestItem[];
}
export interface SpeakingSet {
  setId: string;
  level: Level;
  /**
   * @minItems 1
   */
  repeat: {
    /**
     * This interface was referenced by `SpeakingSet`'s JSON-Schema
     * via the `definition` "repeatId".
     */
    id: string;
    hanzi: string;
    pinyin: string;
    grammarIds: GrammarIds;
    /**
     * null when nothing is recorded
     */
    audio: string | null;
  }[];
  /**
   * @minItems 1
   */
  pictures: {
    /**
     * This interface was referenced by `SpeakingSet`'s JSON-Schema
     * via the `definition` "pictureId".
     */
    id: string;
    /**
     * Relative to assets/images/
     */
    image: string;
    /**
     * One plain English sentence describing the scene
     */
    alt: string;
  }[];
  /**
   * @minItems 1
   */
  questions: {
    /**
     * This interface was referenced by `SpeakingSet`'s JSON-Schema
     * via the `definition` "questionId".
     */
    id: string;
    hanzi: string;
  }[];
}
export interface TalkFile {
  opener: Line;
  /**
   * @minItems 1
   */
  starters: Line[];
  /**
   * @minItems 1
   */
  topics: Topic[];
}
export interface Line {
  id: string;
  hanzi: string;
  pinyin: string;
  english: string;
  /**
   * null when nothing is recorded
   */
  audio: string | null;
}
export interface Topic {
  id: string;
  title: string;
  hanzi: string;
  pinyin: string;
  scene: string;
  targetGrammarIds: GrammarIds;
  firstMessage: Line;
}
export interface TestItemDefinitions {
  [k: string]: unknown;
}
export interface WordCard {
  id: string;
  word: string;
  pinyin: string;
  level: Level;
  /**
   * N of @N, shown as New meaning at HSK N
   */
  sense: Level | null;
  /**
   * Order of introduction inside the level (docs/vocabulary.md 3.2)
   */
  rank: number;
  pos: string;
  topic:
    | "Basic Info"
    | "Daily Life"
    | "Education"
    | "Workplace"
    | "Nature & Environment"
    | "Contemporary Society"
    | "Culture & Traditions";
  /**
   * @minItems 1
   */
  meanings: string[];
  /**
   * One short, unambiguous meaning for the word quiz
   */
  gloss: string;
  measureWords: {
    word: string;
    pinyin: string;
  }[];
  /**
   * @minItems 1
   */
  parts: {
    char: string;
    pinyin: string;
    meaning: string;
  }[];
  example: {
    before: string;
    after: string;
    pinyin: string;
    english: string;
  };
  /**
   * Text recorded when the word alone would be read wrongly
   */
  say: string | null;
  separable: boolean;
  grammarId: string | null;
  note: string | null;
  audio: {
    /**
     * null when nothing is recorded
     */
    word: string | null;
    /**
     * null when nothing is recorded
     */
    example: string | null;
  };
}
export interface WritingSentenceTask {
  id: string;
  level: Level;
  word: string;
  /**
   * Relative to assets/images/
   */
  image: string;
  minHanzi: number;
  modelSentence: Sentence;
}
export interface Sentence {
  hanzi: string;
  pinyin: string;
  english: string;
}
