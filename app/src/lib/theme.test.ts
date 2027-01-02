import { expect, test } from "vitest";
import {
  aboveLevelTone,
  answerTone,
  toneVariables,
  colors,
  ratingTone,
  resultTone,
  scoreTone,
  sections,
  sectionVariables,
  sourceTone,
  statusTone,
  verdictTone,
  writeTheme,
} from "./theme";

const hsk3 = { passRatio: 180 / 300, passScore: 180 };
const bandOnly = { passRatio: null, passScore: null };
const pass = verdictTone(true);
const fail = verdictTone(false);
const neutral = scoreTone(100, bandOnly);

// docs/agent-brief.md, Design.
test("text and page colours are those of the brief", () => {
  expect([colors.text, colors.secondaryText, colors.page]).toEqual([
    "#2A2640",
    "#6B6680",
    "#F6F5FB",
  ]);
});

// The values most prototype screens use.
test("cards, lines, danger and the colour outside a section", () => {
  expect([colors.card, colors.line, colors.danger, colors.brand]).toEqual([
    "#FFFFFF",
    "#E3E0EE",
    "#B5333A",
    "#5B4FD9",
  ]);
  expect(Object.values(sections).map((s) => s.action)).toEqual([
    "#6A5AE0",
    "#256DB0",
    "#157A62",
    "#B5481B",
    "#5B4FD9",
    "#5B4FD9",
  ]);
});

test("white is readable on every filled button", () => {
  const filled = Object.values(sections).map((s) => s.action);
  for (const background of [...filled, colors.brand, colors.danger])
    expect(
      contrast(colors.card, background),
      background,
    ).toBeGreaterThanOrEqual(4.5);
});

// docs/code-standards.md §1, theme: every value, as custom properties.
test("the theme is written as custom properties", () => {
  writeTheme(document.documentElement);
  const style = document.documentElement.style;
  expect(
    Object.fromEntries(
      Array.from(style, (name) => [name, style.getPropertyValue(name)]),
    ),
  ).toEqual({
    "--text": colors.text,
    "--secondary-text": colors.secondaryText,
    "--page": colors.page,
    "--card": colors.card,
    "--line": colors.line,
    "--danger": colors.danger,
    "--danger-pale": "#F0D4D6",
    "--danger-pale-text": "#9E252C",
    "--grid": colors.grid,
    "--guide": colors.guide,
    "--shadow-guide": "0 8px 24px color-mix(in srgb, #2FA36B 12%, transparent)",
    "--outline-strong": colors.outlineStrong,
    "--radius-small": "8px",
    "--radius-control": "12px",
    "--radius-medium": "16px",
    "--radius-card": "22px",
    "--tap": "44px",
    "--accent": "#5B4FD9",
    "--accent-text": "#5B4FD9",
    "--action": "#5B4FD9",
    "--accent-wash": "color-mix(in srgb, #5B4FD9 5%, #FFFFFF)",
    "--accent-pale": "color-mix(in srgb, #5B4FD9 8%, #FFFFFF)",
    "--accent-soft": "color-mix(in srgb, #5B4FD9 10%, #FFFFFF)",
    "--accent-tint": "color-mix(in srgb, #5B4FD9 12%, #FFFFFF)",
    "--accent-line": "color-mix(in srgb, #5B4FD9 20%, #FFFFFF)",
    "--accent-edge": "color-mix(in srgb, #5B4FD9 35%, #FFFFFF)",
    "--focus-ring": "3px solid #5B4FD9",
    "--shadow-control":
      "0 2px 8px color-mix(in srgb, #5B4FD9 12%, transparent)",
    "--shadow-picker": "0 2px 8px color-mix(in srgb, #5B4FD9 8%, transparent)",
    "--shadow-card": "0 6px 20px color-mix(in srgb, #5B4FD9 8%, transparent)",
    "--shadow-action":
      "0 6px 16px color-mix(in srgb, #5B4FD9 24%, transparent)",
    "--shadow-float":
      "0 12px 32px color-mix(in srgb, #5B4FD9 12%, transparent)",
    "--shadow-picture":
      "0 6px 10px color-mix(in srgb, #5B4FD9 22%, transparent)",
  });
});

test("a section has its own accent, action and gradient", () => {
  expect(sectionVariables("vocabulary")).toEqual({
    "--accent": "#2F7CC4",
    "--accent-text": "#1E5C99",
    "--action": "#256DB0",
    "--accent-wash": "color-mix(in srgb, #2F7CC4 5%, #FFFFFF)",
    "--accent-pale": "color-mix(in srgb, #2F7CC4 8%, #FFFFFF)",
    "--accent-soft": "color-mix(in srgb, #2F7CC4 10%, #FFFFFF)",
    "--accent-tint": "color-mix(in srgb, #2F7CC4 12%, #FFFFFF)",
    "--accent-line": "color-mix(in srgb, #2F7CC4 20%, #FFFFFF)",
    "--accent-edge": "color-mix(in srgb, #2F7CC4 35%, #FFFFFF)",
    "--focus-ring": "3px solid #1E5C99",
    "--shadow-control":
      "0 2px 8px color-mix(in srgb, #2F7CC4 12%, transparent)",
    "--shadow-picker": "0 2px 8px color-mix(in srgb, #2F7CC4 8%, transparent)",
    "--shadow-card": "0 6px 20px color-mix(in srgb, #2F7CC4 8%, transparent)",
    "--shadow-action":
      "0 6px 16px color-mix(in srgb, #256DB0 24%, transparent)",
    "--shadow-float":
      "0 12px 32px color-mix(in srgb, #2F7CC4 12%, transparent)",
    "--shadow-picture":
      "0 6px 10px color-mix(in srgb, #2F7CC4 22%, transparent)",
    "--gradient-angle": "200deg",
    "--gradient-from": "#EAF6FF",
    "--gradient-to": "#CFE6FA",
    "--page-gradient":
      "linear-gradient(var(--gradient-angle), var(--gradient-from), var(--gradient-to))",
  });
});

test.each`
  section         | accent       | text         | light        | dark
  ${"writing"}    | ${"#6A5AE0"} | ${"#5B4FD9"} | ${"#F4F0FF"} | ${"#E4DCFF"}
  ${"vocabulary"} | ${"#2F7CC4"} | ${"#1E5C99"} | ${"#EAF6FF"} | ${"#CFE6FA"}
  ${"listening"}  | ${"#1F9E80"} | ${"#146E58"} | ${"#EFFBF6"} | ${"#CFF3E6"}
  ${"testme"}     | ${"#E07A4B"} | ${"#A8451B"} | ${"#FFF2EA"} | ${"#FFD9C6"}
  ${"talk"}       | ${"#6A5AE0"} | ${"#453AB8"} | ${"#F3F0FF"} | ${"#E0ECFF"}
  ${"account"}    | ${"#6A5AE0"} | ${"#5B4FD9"} | ${"#F6F5FB"} | ${"#F6F5FB"}
`(
  "$section has its colours",
  ({ section, accent, text, light, dark }: Record<string, string>) => {
    const found = sections[section as keyof typeof sections];
    expect([found.accent, found.text, ...found.gradient]).toEqual([
      accent,
      text,
      light,
      dark,
    ]);
  },
);

const toneOf = ({ background, border, text }: (typeof ratingTone)["again"]) => [
  background,
  border,
  text,
];
const red = ["#FBE5E3", "#F0B9B5", "#9E252C"];
const amber = ["#FFF3DF", "#F0CE91", "#8A4C08"];
const green = ["#E6F6EE", "#9FD8BC", "#156642"];
const blue = ["#E6F3FF", "#A5CEF5", "#185087"];

// docs/srs.md and scripts/passrule.py, RATING_TONES.
test.each([
  ["again", red],
  ["hard", amber],
  ["good", green],
  ["easy", blue],
] as const)("the rating %s has its colour", (rating, tone) => {
  expect(toneOf(ratingTone[rating])).toEqual(tone);
});

// docs/vocabulary.md, Status enum & shared tones. A status reuses the colour of
// its rating on purpose, and new is neutral.
test.each([
  ["new", ["#F3EFF7", "#8E88A8", "#57526B"]],
  ["learning", blue],
  ["due", amber],
  ["mistake", red],
  ["mastered", green],
] as const)("the status %s has its colour", (status, tone) => {
  expect(toneOf(statusTone[status])).toEqual(tone);
});

// docs/account.md (text colours) and scripts/passrule.py, TONE_PASS,
// TONE_BELOW and TONE_NEUTRAL.
test.each([
  ["passed", pass, ["#2FA36B", "#E3F4EB", "#1F7A55"]],
  ["below", fail, ["#E07A4B", "#FFF0E6", "#A8451B"]],
  ["neutral", neutral, ["#8E88A8", "#F3EFF7", "#57526B"]],
])("the %s score tone", (_, tone, expected) => {
  expect([tone.bar, tone.background, tone.text]).toEqual(expected);
});

test("passed and below look different", () => {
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
    ...Object.values(answerTone),
    pass,
    fail,
    neutral,
  ].map((tone) => [tone.text, [tone.background]] as const),
])("%s is readable on %j", (text, backgrounds) => {
  for (const background of backgrounds)
    expect(contrast(text, background), background).toBeGreaterThanOrEqual(4.5);
});

// docs/code-standards.md §1, QuizOption: the letter is white on the border
// colour; §4 rule 12.
test.each(Object.values(answerTone))(
  "white is readable on $border",
  ({ border }) => {
    expect(contrast(colors.card, border)).toBeGreaterThanOrEqual(4.5);
  },
);

test("a tone is handed to a stylesheet as custom properties", () => {
  expect(toneVariables(answerTone.wrong)).toEqual({
    "--tone-background": "#FDECE8",
    "--tone-border": "#C43E3E",
    "--tone-text": "#9E252C",
  });
});

// docs/vocabulary.md 5.1: the source of a saved word, and a level above.
test("a saved word's source and a level above have their colours", () => {
  expect(sourceTone).toEqual({
    talk: { background: "#F4F0FF", text: "#5B4FD9" },
    test: { background: "#FFF2EA", text: "#A8451B" },
  });
  expect(toneOf(aboveLevelTone)).toEqual(amber);
  expect(toneVariables(sourceTone.talk)).toEqual({
    "--tone-background": "#F4F0FF",
    "--tone-text": "#5B4FD9",
  });
});

test("only green fills a finished progress bar", () => {
  expect(toneVariables(statusTone.mastered)).toMatchObject({
    "--tone-bar": "#2FA36B",
  });
  expect(toneVariables(statusTone.due)).not.toHaveProperty("--tone-bar");
  // The tone says it, not which object it is.
  expect(toneVariables({ ...statusTone.mastered })).toHaveProperty(
    "--tone-bar",
    "#2FA36B",
  );
});

// Kept darker than drawn: the drawing's #9E565B is 3.8 to 1.
test("a dangerous button that cannot be pressed is readable", () => {
  const root = document.createElement("div");
  writeTheme(root);
  const value = (name: string) => root.style.getPropertyValue(name);
  expect(
    contrast(value("--danger-pale-text"), value("--danger-pale")),
  ).toBeGreaterThanOrEqual(4.5);
});

// The writing box under prefers-contrast: more (ui/HanziWriterBox).
test("the stronger outline has 3:1 on the writing box", () => {
  expect(contrast(colors.card, colors.outlineStrong)).toBeGreaterThanOrEqual(3);
  expect(contrast(colors.card, colors.outline)).toBeLessThan(3);
});
