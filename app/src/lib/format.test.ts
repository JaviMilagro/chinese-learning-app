import { expect, test } from "vitest";
import {
  capitalize,
  count,
  duration,
  plural,
  rate,
  examSummary,
  laterFrom,
  lockHint,
  optionLetter,
  passKept,
  passRule,
  scoreOutOf,
  unlockRule,
  times,
  SECTIONS,
  verdictOf,
} from "./format";
import { byId } from "./levels";

// docs/code-standards.md §1, format.
test.each([
  [75, "1:15"],
  [0, "0:00"],
  [1, "0:01"],
  [59.6, "1:00"],
  [3600, "60:00"],
  [-1, "0:00"],
  [-61, "0:00"],
  [Number.NaN, "0:00"],
  [Number.POSITIVE_INFINITY, "0:00"],
])("duration(%d) is %s", (seconds, text) => {
  expect(duration(seconds)).toBe(text);
});

test("counts have thousands separators", () => {
  expect(count(300)).toBe("300");
  expect(count(10940)).toBe("10,940");
});

test("plural", () => {
  expect(plural(1, "word")).toBe("1 word");
  expect(plural(0, "word")).toBe("0 words");
  expect(plural(1200, "character")).toBe("1,200 characters");
});

test("capitalize", () => {
  expect(capitalize("tomorrow")).toBe("Tomorrow");
  expect(capitalize("")).toBe("");
});

test.each([
  [0.75, "0.75×"],
  [0.8, "0.8×"],
  [1, "1×"],
])("rate(%d) is %s", (speed, label) => {
  expect(rate(speed)).toBe(label);
});

// docs/test-me.md §7: label and value are shown together.
test.each([
  [1, "Pass mark", "120 / 200", "Pass ≥ 120"],
  [3, "Pass mark", "180 / 300", "Pass ≥ 180"],
  [5, "App benchmark", "180 / 300 (no official pass)", "Benchmark ≥ 180"],
  [7, "Result", "Band only", "Band only"],
])("the rule of HSK %i", (id, label, value, short) => {
  expect(passRule(byId(id).exam)).toMatchObject({ label, value, short });
});

test.each([
  [1, 100, "20 pts to pass"],
  [1, 120, "Passed"],
  [3, 179, "1 pt to pass"],
  [3, 180, "Passed"],
  [5, 179, "1 pt to benchmark"],
  [5, 180, "Benchmark met"],
  [7, 400, "Band estimate"],
])("HSK %i with %i points: %s", (id, total, words) => {
  expect(passRule(byId(id).exam).gap(total)).toBe(words);
});

// docs/test-me.md §2 and §7: the HSK 7–9 headline is the mean section score.
test.each([
  [1, 120, "120 / 200"],
  [3, 179, "179 / 300"],
  [5, 180, "180 / 300"],
  // Five sections out of 100: their mean, rounded half up.
  [7, 353, "71 / 100 mean"],
])("the score of HSK %i for %i", (id, total, words) => {
  expect(scoreOutOf(byId(id).exam, total)).toBe(words);
});

// docs/test-me.md §2: the paper transfer counts in a full mock only.
test("an exam in one line", () => {
  const { sections, miniSections, transferMin } = byId(3).exam;
  expect(examSummary(sections, transferMin)).toBe("70 questions · ~78 min");
  expect(examSummary(miniSections ?? [], 0)).toBe("20 questions · ~20 min");
});

// docs/test-me.md §1, level gating.
test.each([
  [1, "Score 120 / 200 on the HSK 1 mock to unlock HSK 2"],
  [3, "Score 180 / 300 on the HSK 3 mock to unlock HSK 4"],
  [5, "Score 180 / 300 on the HSK 5 mock (app benchmark) to unlock HSK 6"],
  [6, "Score 180 / 300 on the HSK 6 mock (app benchmark) to unlock HSK 7–9"],
])("the unlock sentence after HSK %i", (id, words) => {
  expect(unlockRule(byId(id).exam, byId(id + 1))).toBe(words);
});

test("a level without a pass line unlocks nothing", () => {
  expect(() => unlockRule(byId(7).exam, byId(7))).toThrow("no pass line");
});

// docs/contracts/app.md, Levels.
test.each([
  [2, 1, "Score 120 / 200 on the HSK 1 mock to unlock HSK 2"],
  [3, 2, "Score 180 / 300 on the HSK 2 mock to unlock HSK 3"],
  [3, 1, "Unlocks after HSK 2"],
  [4, 3, "Coming later"],
  [4, 4, "Coming later"],
  [5, 4, "Coming later"],
  [7, 1, "Coming later"],
])("the hint for level %i with %i unlocked", (level, highest, words) => {
  expect(lockHint(level, highest)).toBe(words);
});

test("a level that can be picked has no hint", () => {
  expect(() => lockHint(3, 3)).toThrow("not locked");
});

test("a clip is played once or twice", () => {
  expect([times(1), times(2)]).toEqual(["once", "twice"]);
});

test("the letters of the options", () => {
  expect([0, 1, 2, 3].map(optionLetter).join("")).toBe("ABCD");
});

test("the levels without lessons are one line from the first of them", () => {
  expect(laterFrom(4)).toBe("HSK 4 and above · Coming later");
  expect(laterFrom(5)).toBe("HSK 5 and above · Coming later");
});

// The server's word on passing stands; the line only counts what is missing.
test.each([
  [2, 200, true, "Passed"],
  [2, 150, true, "Passed"],
  [2, 179, false, "1 pt to pass"],
  [2, 200, false, "Not passed"],
  [1, 108, false, "12 pts to pass"],
  [5, 190, true, "Benchmark met"],
])("HSK %i, %i, passed %s reads %s", (level, total, passed, words) => {
  expect(verdictOf(byId(level).exam, total, passed)).toBe(words);
});

test("a kept pass names the level that waits", () => {
  expect(passKept("HSK 4")).toBe(
    "Your pass is kept. HSK 4 opens when its lessons arrive.",
  );
});

test("the three sections have their names", () => {
  expect(SECTIONS).toEqual({ L: "Listening", R: "Reading", W: "Writing" });
});

test("a level that is band only has no verdict but the band's words", () => {
  expect(verdictOf(byId(7).exam, 250, true)).toBe("Band estimate");
});
