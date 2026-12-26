// What a learner picks on the hub: the skills and the number of questions
// (docs/test-me.md §1, §4.1).

import type { TestItem } from "../../lib/content-types";

export type Skill = NonNullable<TestItem["skill"]>;

// In the order they are offered.
const SKILLS: readonly Skill[] = [
  "reading",
  "pinyin",
  "grammar",
  "listening",
  "chars",
];

export const SIZES = [5, 10, 20] as const;
const USUAL_SIZE = 10;

const LABELS: Record<Skill, string> = {
  reading: "Reading & Vocab",
  pinyin: "Pinyin & Tones",
  grammar: "Sentences",
  listening: "Listening",
  chars: "Chars & Writing",
};

// HSK 3 and above call the sentence questions by what they practise there.
export const skillLabel = (skill: Skill, level: number) =>
  skill === "grammar" && level >= 3 ? "Grammar & Order" : LABELS[skill];

// The skills a level has questions for.
export const skillsIn = (items: readonly TestItem[]) =>
  SKILLS.filter((skill) => items.some((item) => item.skill === skill));

// What the address asks for. Nothing valid means every skill, and the usual
// number.
export function pickedSkills(
  asked: string | null,
  offered: readonly Skill[],
): readonly Skill[] {
  const named = asked?.split(",") ?? [];
  const picked = offered.filter((skill) => named.includes(skill));
  return picked.length > 0 ? picked : offered;
}

export const pickedSize = (asked: string | null) =>
  SIZES.find((size) => String(size) === asked) ?? USUAL_SIZE;
