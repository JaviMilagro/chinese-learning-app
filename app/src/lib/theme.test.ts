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

// docs/agent-brief.md, Design.
test("text, page and section colours are those of the brief", () => {
  expect(colors).toEqual({
    text: "#2A2640",
    secondaryText: "#6B6680",
    page: "#F6F5FB",
  });
  expect(sections).toEqual({
    writing: {
      accent: "#6A5AE0",
      text: "#5B4FD9",
      gradient: ["#F4F0FF", "#E4DCFF"],
    },
    vocabulary: {
      accent: "#2F7CC4",
      text: "#1E5C99",
      gradient: ["#EAF6FF", "#CFE6FA"],
    },
    listening: {
      accent: "#1F9E80",
      text: "#146E58",
      gradient: ["#EFFBF6", "#CFF3E6"],
    },
    testme: {
      accent: "#E07A4B",
      text: "#A8451B",
      gradient: ["#FFF2EA", "#FFD9C6"],
    },
  });
});

// docs/srs.md and scripts/passrule.py, RATING_TONES.
const red = { background: "#FBE5E3", border: "#F0B9B5", text: "#9E252C" };
const amber = { background: "#FFF3DF", border: "#F0CE91", text: "#8A4C08" };
const green = { background: "#E6F6EE", border: "#9FD8BC", text: "#156642" };
const blue = { background: "#E6F3FF", border: "#A5CEF5", text: "#185087" };

test("each rating has its colour", () => {
  expect(ratingTone).toEqual({
    again: red,
    hard: amber,
    good: green,
    easy: blue,
  });
});

// docs/vocabulary.md, Status enum & shared tones. A status reuses the colour of
// its rating on purpose, and new is neutral.
test("each status has its colour", () => {
  expect(statusTone).toEqual({
    new: { background: "#F3EFF7", border: "#8E88A8", text: "#57526B" },
    learning: blue,
    due: amber,
    mistake: red,
    mastered: green,
  });
});

// docs/account.md (text colours) and scripts/passrule.py, TONE_PASS,
// TONE_BELOW and TONE_NEUTRAL.
test("the score tones", () => {
  expect(pass).toEqual({
    bar: "#2FA36B",
    background: "#E3F4EB",
    text: "#1F7A55",
  });
  expect(fail).toEqual({
    bar: "#E07A4B",
    background: "#FFF0E6",
    text: "#A8451B",
  });
  expect(neutral).toEqual({
    bar: "#8E88A8",
    background: "#F3EFF7",
    text: "#57526B",
  });
  expect(pass).not.toEqual(fail);
});

// docs/code-standards.md §1, theme. The pass line comes from the exam.
test.each([
  [0.6, 59, fail],
  [0.6, 60, pass],
  [0.6, 61, pass],
  [0.7, 69, fail],
  [0.7, 70, pass],
  // 0.55 × 100 is 55.000000000000007 in floating point.
  [0.55, 55, pass],
])("pass line %d: a score of %i%%", (passRatio, percent, tone) => {
  expect(scoreTone(percent, { passRatio })).toEqual(tone);
});

test("with no pass line a score is neutral", () => {
  expect(scoreTone(0, bandOnly)).toEqual(neutral);
});

test.each([
  [180, 179, fail],
  [180, 180, pass],
  [120, 119, fail],
  [120, 120, pass],
])("pass score %i: a total of %i", (passScore, total, tone) => {
  expect(resultTone({ passScore }, total)).toEqual(tone);
});

test("with no pass line a result is neutral", () => {
  expect(resultTone(bandOnly, 180)).toEqual(neutral);
  expect(resultTone(hsk3, 180)).toEqual(pass);
});

// WCAG 2 contrast ratio.
const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [low = 0, high = 0] = [luminance(a), luminance(b)].sort();
  return (high + 0.05) / (low + 0.05);
};

// docs/agent-brief.md: text is readable on white, on the page colour and on the
// light end of a gradient.
const surfaces = ["#FFFFFF", colors.page];
const lightEnds = Object.values(sections).map((s) => s.gradient[0]);
test.each([
  ...[colors.text, colors.secondaryText].map(
    (text) => [text, [...surfaces, ...lightEnds]] as const,
  ),
  ...Object.values(sections).map(
    (s) => [s.text, [...surfaces, s.gradient[0]]] as const,
  ),
  ...[
    ...Object.values(ratingTone),
    ...Object.values(statusTone),
    pass,
    fail,
    neutral,
  ].map((tone) => [tone.text, [tone.background]] as const),
])("%s is readable on %j", (text, backgrounds) => {
  for (const background of backgrounds)
    expect(contrast(text, background), background).toBeGreaterThanOrEqual(4.5);
});
