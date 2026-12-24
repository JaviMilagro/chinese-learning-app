import { expect, test } from "vitest";
import {
  colors,
  ratingTone,
  resultTone,
  scoreTone,
  sections,
  statusTone,
  verdictTone,
} from "./theme";

const hsk3 = { passRatio: 180 / 300, passScore: 180 };
const bandOnly = { passRatio: null, passScore: null };
const pass = verdictTone(true);
const fail = verdictTone(false);
const neutral = scoreTone(100, bandOnly);

// docs/code-standards.md §1, theme.
test.each([
  [59, fail],
  [60, pass],
  [61, pass],
])("a score of %i% against a pass line of 60%", (percent, tone) => {
  expect(scoreTone(percent, hsk3)).toBe(tone);
});

test("with no pass line a score is neutral", () => {
  expect(scoreTone(0, bandOnly)).toBe(neutral);
  expect(neutral).not.toEqual(pass);
  expect(neutral).not.toEqual(fail);
});

test("the verdict follows the exact score: 179 and 180 of 300", () => {
  expect(resultTone(hsk3, 179)).toBe(fail);
  expect(resultTone(hsk3, 180)).toBe(pass);
  expect(resultTone(bandOnly, 180)).toBe(neutral);
});

// docs/vocabulary.md, Status enum & shared tones.
test("a status has the colour of its rating everywhere", () => {
  expect(statusTone.mistake).toBe(ratingTone.again);
  expect(statusTone.due).toBe(ratingTone.hard);
  expect(statusTone.mastered).toBe(ratingTone.good);
  expect(statusTone.learning).toBe(ratingTone.easy);
  expect(statusTone.new).not.toEqual(ratingTone.again);
});

// docs/agent-brief.md, section colours.
test("section and text colours are those of the brief", () => {
  expect(Object.values(sections).map((s) => s.accent)).toEqual([
    "#6A5AE0",
    "#2F7CC4",
    "#1F9E80",
    "#E07A4B",
  ]);
  expect(colors.text).toBe("#2A2640");
});
