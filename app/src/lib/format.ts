// The words for numbers, durations and exam rules, the same on every screen.

import {
  byId,
  levelState,
  passes,
  type Exam,
  type HskLevel,
  type Section,
} from "./levels";

// A negative or unknown length, such as a clip's before it loads, is 0:00.
export function duration(seconds: number): string {
  const total = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  const rest = String(total % 60).padStart(2, "0");
  return `${String(Math.floor(total / 60))}:${rest}`;
}

export function count(n: number): string {
  return n.toLocaleString("en-US");
}

export function plural(n: number, word: string): string {
  return `${count(n)} ${word}${n === 1 ? "" : "s"}`;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// A time on the learner's clock.
export const clockTime = (at: string) =>
  new Date(at).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

// How often the exam plays a clip: once or twice.
export function times(plays: number): string {
  return plays === 1 ? "once" : "twice";
}

// Every speed label.
export function rate(speed: number): string {
  return `${String(speed)}×`;
}

// docs/test-me.md §7: official pass marks, the app's own benchmark at HSK 5–6,
// and a band only at HSK 7–9.
export function passRule(exam: Exam) {
  const { maxScore, passScore, official } = exam;
  if (maxScore === null || passScore === null)
    return {
      label: "Result",
      value: "Band only",
      short: "Band only",
      gap: () => "Band estimate",
    };
  const line = `${String(passScore)} / ${String(maxScore)}`;
  const words = official
    ? {
        label: "Pass mark",
        value: line,
        short: `Pass ≥ ${String(passScore)}`,
        target: "pass",
        met: "Passed",
      }
    : {
        label: "App benchmark",
        value: `${line} (no official pass)`,
        short: `Benchmark ≥ ${String(passScore)}`,
        target: "benchmark",
        met: "Benchmark met",
      };
  const { label, value, short, target, met } = words;
  return {
    label,
    value,
    short,
    // What a total is short of the line, or that it has reached it.
    gap: (total: number) =>
      passes(exam, total)
        ? met
        : `${plural(passScore - total, "pt")} to ${target}`,
  };
}

// What a result says of its total: the mock report and the profile say the same.
// Whether it passed is as the server stored it; the line is only counted for how
// far short a total is.
export function verdictOf(exam: Exam, total: number, passed: boolean) {
  const rule = passRule(exam);
  // What the rule says of a full score is its word for a pass.
  if (passed) return rule.gap(exam.maxScore ?? total);
  return passes(exam, total) ? "Not passed" : rule.gap(total);
}

// Only a full mock unlocks (docs/test-me.md §2.2).
export const ONLY_FULL_OPENS = "Only a full mock opens the next level.";

// A passed mock below a level whose lessons are not in the app yet.
export const passKept = (label: string) =>
  `Your pass is kept. ${label} opens when its lessons arrive.`;

// The sections of a mock, by the id its paper and its result give them.
export const SECTIONS: Record<string, string> = {
  L: "Listening",
  R: "Reading",
  W: "Writing",
};

// `total` is the sum of the section scores. HSK 7–9 has no total out of a
// maximum, so its headline is their mean.
export function scoreOutOf({ maxScore, sections }: Exam, total: number) {
  return maxScore === null
    ? `${String(Math.round(total / sections.length))} / 100 mean`
    : `${String(total)} / ${String(maxScore)}`;
}

export function examSummary(
  sections: readonly Section[],
  transferMin: number,
): string {
  const items = sections.reduce((sum, s) => sum + s.items, 0);
  const minutes = sections.reduce((sum, s) => sum + s.minutes, transferMin);
  return `${plural(items, "question")} · ~${String(minutes)} min`;
}

// What opens the level `next`, given the exam of the level below it. Only
// HSK 7–9 has no pass line, and nothing comes after it.
export function unlockRule(exam: Exam, next: HskLevel): string {
  if (exam.passScore === null)
    throw new Error(`Level ${String(exam.level)} has no pass line`);
  const benchmark = exam.official ? "" : " (app benchmark)";
  return `Score ${String(exam.passScore)} / ${String(exam.maxScore)} on the ${byId(exam.level).label} mock${benchmark} to unlock ${next.label}`;
}

// What passing the full mock of the level below does for `next`.
export const mockOpens = (next: HskLevel) =>
  `Passing the full mock opens ${next.label}.`;

// Said of a level that has no content yet.
export const COMING_LATER = "Coming later";

// The one line for `level` and all above it, which have no lessons yet.
export const laterFrom = (level: number) =>
  `${byId(level).label} and above · ${COMING_LATER}`;

// docs/contracts/app.md, Levels: the one hint for a level that cannot be
// picked. For learners who have finished onboarding.
export function lockHint(level: number, highest: number): string {
  const state = levelState(level, highest);
  if (state === "selectable")
    throw new Error(`Level ${String(level)} is not locked`);
  if (state === "coming_later") return COMING_LATER;
  return level === highest + 1
    ? unlockRule(byId(highest).exam, byId(level))
    : `Unlocks after ${byId(level - 1).label}`;
}

// The letter of an option of a question, from 0.
export const optionLetter = (index: number) => "ABCD".charAt(index);
