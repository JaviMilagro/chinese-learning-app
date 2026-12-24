// Generated from shared/schemas/ by `npm run types`. Do not edit.

/**
 * This interface was referenced by `SharedDefinitions`'s JSON-Schema
 * via the `definition` "level".
 */
export type Level = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type CharacterFile = CharacterCard[];
/**
 * This interface was referenced by `SharedDefinitions`'s JSON-Schema
 * via the `definition` "grammarIds".
 */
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
  "defs.schema.json": SharedDefinitions;
  "exam-formats.schema.json": ExamFormats;
  "groups.schema.json": CharacterGroups;
  "listening-clips.schema.json": ClipFile;
  "speaking.schema.json": SpeakingSet;
  "synonyms.schema.json": SynonymGroups;
  "talk.schema.json": TalkFile;
  "words.schema.json": WordFile;
  "writing-sentences.schema.json": WritingSentenceFile;
}
export interface CharacterCard {
  char: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  pinyin: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  meaning: string;
  /**
   * handwriteLevel; HSK 1 and 2 share 2
   */
  level: 2 | 3;
  firstLevel: Level;
  exampleWord: {
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    word: string;
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    pinyin: string;
  };
  recall: {
    before: string;
    after: string;
    pinyinBefore: string;
    pinyinAfter: string;
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    english: string;
  };
  audio: {
    /**
     * null when nothing is recorded
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "audio".
     */
    char: string | null;
    /**
     * null when nothing is recorded
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "audio".
     */
    sentence: string | null;
  };
}
export interface SharedDefinitions {
  [k: string]: unknown;
}
/**
 * This interface was referenced by `SharedDefinitions`'s JSON-Schema
 * via the `definition` "sentence".
 */
export interface Sentence {
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  hanzi: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  pinyin: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  english: string;
}
/**
 * This interface was referenced by `SharedDefinitions`'s JSON-Schema
 * via the `definition` "line".
 */
export interface Line {
  id: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  hanzi: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  pinyin: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  english: string;
  /**
   * null when nothing is recorded
   *
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "audio".
   */
  audio: string | null;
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
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "part".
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
      /**
       * This interface was referenced by `SharedDefinitions`'s JSON-Schema
       * via the `definition` "text".
       */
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
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "part".
     */
    id: string;
    items: number;
  }[];
}
export interface CharacterGroups {
  components: ComponentGroup[];
  lookalikes: string[][];
}
export interface ComponentGroup {
  component: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  name: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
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
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  titleEn: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  titleZh: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  titlePinyin: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  speakerSummary: string;
  audio: {
    /**
     * Relative to assets/audio/
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "audioPath".
     */
    full: string;
    /**
     * Keyed by line id
     */
    lines: {
      /**
       * Relative to assets/audio/
       *
       * This interface was referenced by `SharedDefinitions`'s JSON-Schema
       * via the `definition` "audioPath".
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
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  zh: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  pinyin: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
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
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  promptZh?: string;
  spoken?: {
    /**
     * Relative to assets/audio/
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "audioPath".
     */
    src: string;
    sec: number;
  };
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  promptEn?: string;
  /**
   * @minItems 2
   */
  options: {
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    text: string;
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    pinyin?: string;
    /**
     * Relative to assets/images/
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "imagePath".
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
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  grammarSummary: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  explanation: string;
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
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    hanzi: string;
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    pinyin: string;
    grammarIds: GrammarIds;
    /**
     * null when nothing is recorded
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "audio".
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
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "imagePath".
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
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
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
export interface Topic {
  id: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  title: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  hanzi: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  pinyin: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  scene: string;
  targetGrammarIds: GrammarIds;
  firstMessage: Line;
}
export interface WordCard {
  id: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  word: string;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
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
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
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
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    word: string;
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    pinyin: string;
  }[];
  /**
   * @minItems 1
   */
  parts: {
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    char: string;
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    pinyin: string;
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    meaning: string;
  }[];
  example: {
    before: string;
    after: string;
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
    pinyin: string;
    /**
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "text".
     */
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
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "audio".
     */
    word: string | null;
    /**
     * null when nothing is recorded
     *
     * This interface was referenced by `SharedDefinitions`'s JSON-Schema
     * via the `definition` "audio".
     */
    example: string | null;
  };
}
export interface WritingSentenceTask {
  id: string;
  level: Level;
  /**
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "text".
   */
  word: string;
  /**
   * Relative to assets/images/
   *
   * This interface was referenced by `SharedDefinitions`'s JSON-Schema
   * via the `definition` "imagePath".
   */
  image: string;
  minHanzi: number;
  modelSentence: Sentence;
}
