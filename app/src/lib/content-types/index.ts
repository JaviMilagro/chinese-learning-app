// Generated from shared/schemas/ by `npm run types`. Do not edit.

export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type CharacterFile = CharacterCard[];
/**
 * @minItems 1
 */
export type Tokens =
  | {
      hanzi: string;
      pinyin: string | null;
    }[]
  | null;
export type GrammarIds = string[];
export type ClipFile = ClipDocument[];
/**
 * The reviewed why-lines of Build the sentence
 *
 * @minItems 1
 */
export type SentenceRuleFile = SentenceRule[];
/**
 * @minItems 3
 * @maxItems 10
 */
export type Order = number[];
/**
 * Sentences of the game Build the sentence, one file per level
 *
 * @minItems 1
 */
export type GameSentenceFile = GameSentence[];
/**
 * Word ids never offered as each other's wrong option
 */
export type SynonymGroups = string[][];
/**
 * The words of the Tones game with their spoken tones
 *
 * @minItems 1
 */
export type ToneWordFile = ToneWord[];
export type WordFile = WordCard[];
export type WritingSentenceFile = WritingSentenceTask[];

export interface ContentFiles {
  "characters.schema.json": CharacterFile;
  "exam-formats.schema.json": ExamFormats;
  "exam-instructions.schema.json": ExamInstructions;
  "exam.schema.json": MockForm;
  "groups.schema.json": CharacterGroups;
  "listening-clips.schema.json": ClipFile;
  "quiz.schema.json": QuizFile;
  "sentence-rules.schema.json": SentenceRuleFile;
  "sentences.schema.json": GameSentenceFile;
  "speaking.schema.json": SpeakingSet;
  "synonyms.schema.json": SynonymGroups;
  "talk.schema.json": TalkFile;
  "tones.schema.json": ToneWordFile;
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
export interface ExamInstructions {
  /**
   * One per listening part, spoken before it in every paper of every level
   *
   * @minItems 4
   * @maxItems 4
   */
  listening: ExamInstruction[];
}
/**
 * This interface was referenced by `ExamInstructions`'s JSON-Schema
 * via the `definition` "instruction".
 */
export interface ExamInstruction {
  part: "L1" | "L2" | "L3" | "L4";
  script: string;
  /**
   * @minItems 1
   */
  tokensWithPinyin: {
    hanzi: string;
    pinyin: string | null;
  }[];
  /**
   * null when nothing is recorded
   */
  path: string | null;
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
export interface MockStimulus {
  stimulusId: string;
  level: Level;
  section: "listening" | "reading" | "writing";
  /**
   * Exam part code
   */
  part: string;
  kind:
    | "audio_sentence"
    | "audio_dialogue"
    | "audio_monologue"
    | "audio_word"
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
        /**
         * One plain English sentence that says what the picture shows
         */
        alt?: string;
        isSpare: boolean;
      }[]
    | null;
  mediaAssets: string[];
}
export interface ExamAudio {
  /**
   * null when nothing is recorded
   */
  path: string | null;
  script: string;
  introScript: string | null;
  playCount: 1 | 2;
  pauseBetweenPlaysSec: number;
  durationSec: number | null;
  voices: string[];
}
export interface TestItem {
  itemId: string;
  stimulusId: string | null;
  itemNumber: number;
  level: Level;
  mode: "quick_quiz" | "mock";
  /**
   * Quick Quiz only (docs/test-me.md 4.1)
   */
  skill?: "reading" | "pinyin" | "grammar" | "listening" | "chars";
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
   * docs/test-me.md 3.2 and 5.6; a type is added with its rules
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
    | "write_photo_sentence"
    | "read_word_meaning"
    | "read_meaning_word"
    | "read_word_pinyin"
    | "listen_word_pinyin"
    | "read_gap_choice"
    | "order_words";
  grammarId: string | null;
  showPinyin: "all" | "gap_only" | "none";
  audio?: ExamAudio;
  prompt: {
    hanzi: string | null;
    tokensWithPinyin: Tokens;
    gapPinyin: string | null;
    givenWord: string | null;
    image: string | null;
    minChars: number | null;
    /**
     * One plain English sentence that says what the picture shows
     */
    alt?: string;
    /**
     * The English a quiz question shows: the meaning asked for, or the sentence to build
     */
    english?: string;
    /**
     * Word order: the tiles in the order shown
     *
     * @minItems 3
     * @maxItems 8
     */
    tiles?: {
      hanzi: string;
      pinyin: string;
    }[];
  };
  options: {
    key: "A" | "B" | "C" | "D";
    word: string | null;
    pinyin: string | null;
    meaning: string | null;
    /**
     * Relative to assets/images/
     */
    image?: string;
    /**
     * One plain English sentence that says what the picture shows
     */
    alt?: string;
    /**
     * Quick Quiz: why this wrong option is wrong, shown after answering
     */
    why?: string;
  }[];
  answer: {
    correctKey: "A" | "B" | "C" | "D" | "E" | "F" | null;
    correctOrder: string[] | null;
    targetChar: string | null;
    strokeDataRef: string | null;
    /**
     * Word order: the other natural orders, which also count
     *
     * @maxItems 2
     */
    otherOrders?: string[][];
  };
  review: {
    destination: "vocabulary" | "writing" | "retest";
    vocabWordId: string | null;
    targetChar: string | null;
    grammarId: string | null;
    transcriptPinyin: string | null;
    oneLineExplanation: string | null;
  };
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
  /**
   * @minItems 1
   */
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
export interface SentenceRule {
  id: string;
  line: string;
}
export interface GameSentence {
  id: string;
  level: Level;
  /**
   * Step of difficulty
   */
  step: number;
  /**
   * Word card the sentence belongs to, null for none
   */
  wordId: string | null;
  english: string;
  /**
   * @minItems 3
   * @maxItems 10
   */
  tiles: {
    hanzi: string;
    pinyin: string;
    role:
      | "Who"
      | "When"
      | "Where"
      | "With whom"
      | "How"
      | "Does"
      | "Goes"
      | "Happens"
      | "Is"
      | "Not"
      | "Want/can"
      | "What"
      | "Where to"
      | "How long"
      | "How often"
      | "How much"
      | "Link"
      | "Still"
      | "Also"
      | "把 + thing"
      | "被 + who"
      | "Than"
      | "Ending"
      | "Call"
      | "To whom"
      | "What for"
      | "To what"
      | "Whose"
      | "Which";
    /**
     * Index into clauses
     */
    clause: number;
  }[];
  /**
   * The neutral written orders as indexes of tiles, the recorded or main one first. Shown as right
   *
   * @minItems 1
   * @maxItems 6
   */
  orders: Order[];
  /**
   * A right order with a place, a destination or the object put in front as the topic: not marked wrong, never shown as right
   */
  spoken: Order[];
  /**
   * @minItems 1
   * @maxItems 2
   */
  clauses: {
    /**
     * Name of the block when there are two clauses, else null
     */
    label: string | null;
    ruleId: string;
  }[];
  /**
   * null when nothing is recorded
   */
  audio: string | null;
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
export interface ToneWord {
  wordId: string;
  /**
   * Spoken tone of each syllable
   *
   * @minItems 1
   * @maxItems 2
   */
  tones: number[];
  note: null | "bu" | "yi" | "low3";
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
  /**
   * The word card, at the level of the task.
   */
  wordId: string;
  word: string;
  /**
   * Relative to assets/images/
   */
  image: string;
  /**
   * One plain English sentence describing the scene, without giving the word or the model sentence.
   */
  alt: string;
  minHanzi: number;
  modelSentence: Sentence;
}
export interface Sentence {
  hanzi: string;
  pinyin: string;
  english: string;
}
