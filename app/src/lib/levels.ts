// The HSK levels and their exams, read from the built data. Nothing here is
// typed a second time: a count or a pass mark changes in data/ only.

import examFormats from "../../../data/content/exam-formats.json";
import levelData from "../../../data/hsk/2025/levels.json";
import { CONTENT_MAX_LEVEL } from "./config";
import type { ExamFormat, ExamFormats, ExamSection } from "./content-types";

// Talk To Me's English help.
type EnglishHelp = "guided" | "stuck" | "none";

interface SampleWord {
  word: string;
  pinyin: string;
  meanings: readonly string[];
}

export type Section = ExamSection & { items: number };

export type Exam = Omit<ExamFormat, "sections" | "miniSections"> & {
  sections: Section[];
  miniSections: Section[] | null;
  // The pass line as a share of the maximum; null when there is none.
  passRatio: number | null;
};

export interface HskLevel {
  id: number;
  label: string;
  cumulativeWords: number;
  handwritingCharacters: number;
  exam: Exam;
  recommendedHelp: EnglishHelp;
  sampleWords: readonly SampleWord[];
}

const sample = (word: string, pinyin: string, meaning: string) => ({
  word,
  pinyin,
  meanings: [meaning],
});

// docs/account.md §6 (sample words) and docs/talk-to-me.md §3 (English help).
const PER_LEVEL: {
  level: number;
  help: EnglishHelp;
  words: SampleWord[];
}[] = [
  {
    level: 1,
    help: "guided",
    words: [
      sample("你好", "nǐ hǎo", "hello"),
      sample("朋友", "péngyou", "friend"),
      sample("学习", "xuéxí", "to learn"),
    ],
  },
  {
    level: 2,
    help: "guided",
    words: [
      sample("旅游", "lǚyóu", "trip/travel"),
      sample("准备", "zhǔnbèi", "to prepare"),
      sample("希望", "xīwàng", "to hope"),
    ],
  },
  {
    level: 3,
    help: "stuck",
    words: [
      sample("决定", "juédìng", "to decide"),
      sample("环境", "huánjìng", "environment"),
      sample("习惯", "xíguàn", "habit"),
    ],
  },
  {
    level: 4,
    help: "stuck",
    words: [
      sample("经验", "jīngyàn", "experience"),
      sample("社会", "shèhuì", "society"),
      sample("幽默", "yōumò", "humorous"),
    ],
  },
  {
    level: 5,
    help: "none",
    words: [
      sample("设计", "shèjì", "to design"),
      sample("效率", "xiàolǜ", "efficiency"),
      sample("趋势", "qūshì", "trend"),
    ],
  },
  {
    level: 6,
    help: "none",
    words: [
      sample("探索", "tànsuǒ", "to explore"),
      sample("潜力", "qiánlì", "potential"),
      sample("政策", "zhèngcè", "policy"),
    ],
  },
  {
    level: 7,
    help: "none",
    words: [
      sample("战略", "zhànlüè", "strategy"),
      sample("缘分", "yuánfèn", "fate/affinity"),
      sample("循序渐进", "xúnxù-jiànjìn", "step by step"),
    ],
  },
];

const withItems = (sections: ExamSection[]): Section[] =>
  sections.map((section) => ({
    ...section,
    items: section.parts.reduce((sum, part) => sum + part.items, 0),
  }));

function examOf(format: ExamFormat): Exam {
  const { maxScore, passScore, sections, miniSections } = format;
  return {
    ...format,
    sections: withItems(sections),
    miniSections: miniSections && withItems(miniSections),
    passRatio:
      maxScore === null || passScore === null ? null : passScore / maxScore,
  };
}

// The content validator holds the file to its schema.
const formats = (examFormats as ExamFormats).levels;

function ofLevel<T extends { level: number }>(list: T[], level: number): T {
  const found = list.find((entry) => entry.level === level);
  if (!found) throw new Error(`Nothing for HSK level ${String(level)}`);
  return found;
}

// Marked pure, so that a module using only a type or a function of another one
// does not ship the data.
export const levels: readonly HskLevel[] = /* @__PURE__ */ levelData.map(
  (data) => {
    const own = ofLevel(PER_LEVEL, data.level);
    return {
      id: data.level,
      label: data.label,
      // The words the app holds up to the level, which progress counts
      // (docs/vocabulary.md §5.1), not the syllabus's own number.
      cumulativeWords: data.cumulativeEntries,
      handwritingCharacters: data.handwritingCharacters,
      exam: examOf(ofLevel(formats, data.level)),
      recommendedHelp: own.help,
      sampleWords: own.words,
    };
  },
);

// The levels from the first up to this one, such as "HSK 1–3".
export function rangeLabel(id: number): string {
  const { label } = byId(id);
  return id === 1 ? label : `HSK 1–${String(label.split(/[ –]/).at(-1))}`;
}

// An optional neighbour, such as the level above the top one.
export function find(id: number): HskLevel | null {
  return levels.find((level) => level.id === id) ?? null;
}

// "No level selected" is null, so a caller checks for it before asking.
export function byId(id: number): HskLevel {
  const level = find(id);
  if (!level) throw new Error(`Unknown HSK level: ${String(id)}`);
  return level;
}

export const prev = (id: number) => find(byId(id).id - 1);
export const next = (id: number) => find(byId(id).id + 1);

// HSK 1 and 2 have no speaking test (docs/test-me.md §1).
export const hasSpeakingTest = (level: number) =>
  byId(level).exam.speaking !== null;

export type LevelState = "selectable" | "locked" | "coming_later";

// docs/contracts/app.md, Levels: above the content there is nothing to pick,
// unlocked or not. For learners who have finished onboarding.
export function levelState(id: number, highestUnlocked: number): LevelState {
  if (byId(id).id > CONTENT_MAX_LEVEL) return "coming_later";
  return id <= highestUnlocked ? "selectable" : "locked";
}

export function selectable(profile: {
  highestUnlockedLevel: number | null;
}): HskLevel[] {
  const highest = profile.highestUnlockedLevel ?? 0;
  return levels.filter(
    (level) => levelState(level.id, highest) === "selectable",
  );
}

// docs/test-me.md §7: whether a total reaches the pass line, or null when the
// level has none. It follows the exact score, not a rounded percentage.
export function passes(
  { passScore }: { passScore: number | null },
  total: number,
): boolean | null {
  return passScore === null ? null : total >= passScore;
}

// docs/account.md §4: any selectable level other than the current one, down or
// back up.
export function canSwitchTo(
  target: number,
  {
    hskLevel,
    highestUnlocked,
  }: { hskLevel: number | null; highestUnlocked: number | null },
): boolean {
  return (
    target !== hskLevel &&
    selectable({ highestUnlockedLevel: highestUnlocked }).some(
      (level) => level.id === target,
    )
  );
}

// A mock as the learner knows it, such as "HSK 2 full mock".
export const mockName = (level: number, length: "full" | "mini") =>
  `${byId(level).label} ${length} mock`;
