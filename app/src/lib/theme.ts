// Colour tokens and the rules that colour a rating, a status or a score.

import { passes } from "./levels";
import type { Rating, Status } from "./srs";

export const colors = {
  text: "#2A2640",
  secondaryText: "#6B6680",
  page: "#F6F5FB",
  card: "#FFFFFF",
  line: "#E3E0EE",
  danger: "#B5333A",
  // Under a dangerous button that cannot be pressed yet.
  dangerPale: "#F0D4D6",
  // Outside a section: the purple of Home and the account screens.
  brand: "#5B4FD9",
  // The practice grid behind Writing's character.
  grid: "#C9653F",
  // The writing box: its green lines, which also flash the stroke to make, and
  // the pink outline that is traced.
  guide: "#2FA36B",
  outline: "#F4C3C0",
  // The outline for a learner who asks for more contrast: 3:1 on white.
  outlineStrong: "#D9706C",
} as const;

// docs/agent-brief.md: each section keeps the colour of its Home tile, with a
// darker one for text and `action` for filled buttons under white text. A hex
// that also appears in a score tone below is a separate decision: changing one
// does not change the other. Writing's text colour on the dark end of its
// gradient is 4.48:1, so it sits on white or the light end only.
export const sections = {
  writing: {
    accent: "#6A5AE0",
    action: "#6A5AE0",
    text: "#5B4FD9",
    gradient: ["#F4F0FF", "#E4DCFF"],
    angle: "160deg",
  },
  vocabulary: {
    accent: "#2F7CC4",
    action: "#256DB0",
    text: "#1E5C99",
    gradient: ["#EAF6FF", "#CFE6FA"],
    angle: "200deg",
  },
  listening: {
    accent: "#1F9E80",
    action: "#157A62",
    text: "#146E58",
    gradient: ["#EFFBF6", "#CFF3E6"],
    angle: "160deg",
  },
  testme: {
    accent: "#E07A4B",
    action: "#B5481B",
    text: "#A8451B",
    gradient: ["#FFF2EA", "#FFD9C6"],
    angle: "160deg",
  },
  talk: {
    accent: "#6A5AE0",
    action: colors.brand,
    text: "#453AB8",
    gradient: ["#F3F0FF", "#E0ECFF"],
    angle: "165deg",
  },
  // Account keeps Home's purple on the plain page: its "gradient" is one colour.
  account: {
    accent: "#6A5AE0",
    action: colors.brand,
    text: colors.brand,
    gradient: [colors.page, colors.page],
    angle: "160deg",
  },
} as const;

export type Section = keyof typeof sections;

// Few steps: an element takes the nearest one.
const radius = {
  small: "8px",
  control: "12px",
  medium: "16px",
  card: "22px",
} as const;

// The smallest target a finger gets (docs/code-standards.md §4 rule 12).
const TAP = "44px";

const shade = (color: string, percent: number) =>
  `color-mix(in srgb, ${color} ${String(percent)}%, transparent)`;

// The pale mixes of a section's colour with the card that more than one rule
// takes. A mix used once is written where it is used.
const accentMix = (accent: string, percent: number) =>
  `color-mix(in srgb, ${accent} ${String(percent)}%, ${colors.card})`;

// Everything that takes a section's colours. Shadows and the focus ring are
// here too: a custom property keeps the colour it was written with.
function accentVariables(accent: string, text: string, action: string) {
  return {
    "--accent": accent,
    "--accent-text": text,
    "--action": action,
    "--accent-wash": accentMix(accent, 5),
    "--accent-pale": accentMix(accent, 8),
    "--accent-soft": accentMix(accent, 10),
    "--accent-tint": accentMix(accent, 12),
    "--accent-line": accentMix(accent, 20),
    "--accent-edge": accentMix(accent, 35),
    "--focus-ring": `3px solid ${text}`,
    "--shadow-control": `0 2px 8px ${shade(accent, 12)}`,
    "--shadow-picker": `0 2px 8px ${shade(accent, 8)}`,
    "--shadow-card": `0 6px 20px ${shade(accent, 8)}`,
    "--shadow-action": `0 6px 16px ${shade(action, 24)}`,
    "--shadow-float": `0 12px 32px ${shade(accent, 12)}`,
    // Under the cards drawn in a Home tile's picture, as a drop-shadow.
    "--shadow-picture": `0 6px 10px ${shade(accent, 22)}`,
  };
}

// The custom properties of one section, over the ones `writeTheme` sets.
export function sectionVariables(section: Section): Record<string, string> {
  const { accent, action, text, gradient, angle } = sections[section];
  return {
    ...accentVariables(accent, text, action),
    "--gradient-angle": angle,
    "--gradient-from": gradient[0],
    "--gradient-to": gradient[1],
    // The page's, and of the fill under docked buttons (ui/Dock).
    "--page-gradient":
      "linear-gradient(var(--gradient-angle), var(--gradient-from), var(--gradient-to))",
  };
}

// Called once, at start-up. Stylesheets take every colour from here.
export function writeTheme(root: HTMLElement): void {
  const variables = {
    "--text": colors.text,
    "--secondary-text": colors.secondaryText,
    "--page": colors.page,
    "--card": colors.card,
    "--line": colors.line,
    "--danger": colors.danger,
    "--danger-pale": colors.dangerPale,
    "--danger-pale-text": red.text,
    "--grid": colors.grid,
    "--guide": colors.guide,
    // Under a card edged in the guide green.
    "--shadow-guide": `0 8px 24px ${shade(colors.guide, 12)}`,
    "--outline-strong": colors.outlineStrong,
    "--radius-small": radius.small,
    "--radius-control": radius.control,
    "--radius-medium": radius.medium,
    "--radius-card": radius.card,
    "--tap": TAP,
    ...accentVariables(colors.brand, colors.brand, colors.brand),
  };
  for (const [name, value] of Object.entries(variables))
    root.style.setProperty(name, value);
}

export interface Tone {
  background: string;
  border: string;
  text: string;
  // The fill of a finished progress bar.
  bar?: string;
}

// The green of what is done or passed, on a bar.
const DONE = colors.guide;

const red = { background: "#FBE5E3", border: "#F0B9B5", text: "#9E252C" };
const amber = { background: "#FFF3DF", border: "#F0CE91", text: "#8A4C08" };
const green = {
  background: "#E6F6EE",
  border: "#9FD8BC",
  text: "#156642",
  bar: DONE,
};
const blue = { background: "#E6F3FF", border: "#A5CEF5", text: "#185087" };
const neutral = { background: "#F3EFF7", border: "#8E88A8", text: "#57526B" };

export const ratingTone: Record<Rating, Tone> = {
  again: red,
  hard: amber,
  good: green,
  easy: blue,
};

// docs/vocabulary.md, Status enum & shared tones.
export const statusTone: Record<Status, Tone> = {
  new: neutral,
  learning: blue,
  due: amber,
  mistake: red,
  mastered: green,
};

// A quiz answer once it is marked. The border colour also fills the letter,
// under white.
export const answerTone: Record<"correct" | "wrong", Tone> = {
  correct: { background: "#E3F7EF", border: "#157A62", text: green.text },
  wrong: { background: "#FDECE8", border: "#C43E3E", text: red.text },
};

// The level of a word above the learner's.
export const aboveLevelTone: Tone = amber;

// Where a word was saved from, in the colours of that section: Talk To Me's are
// the brand's purple.
export const sourceTone = {
  talk: {
    background: sections.writing.gradient[0],
    text: sections.writing.text,
  },
  test: { background: sections.testme.gradient[0], text: sections.testme.text },
} as const;

// A tone as custom properties, for one element and what is inside it.
export function toneVariables(
  tone: Omit<Tone, "border"> & { border?: string },
): Record<string, string> {
  const { background, border, text, bar } = tone;
  return {
    "--tone-background": background,
    ...(border && { "--tone-border": border }),
    "--tone-text": text,
    // As drawn, only green fills a progress bar.
    ...(bar && { "--tone-bar": bar }),
  };
}

export interface ScoreTone {
  bar: string;
  background: string;
  text: string;
}

const passed: ScoreTone = {
  bar: DONE,
  background: "#E3F4EB",
  text: "#1F7A55",
};
const below: ScoreTone = {
  bar: "#E07A4B",
  background: "#FFF0E6",
  text: "#A8451B",
};
const unmarked: ScoreTone = {
  bar: neutral.border,
  background: neutral.background,
  text: neutral.text,
};

// The level's pass line as a rounded percentage, and whether a rounded score
// reaches it; null where the level has none. A screen that says the verdict in
// words takes it from here, as the colour does.
export function passMark(percent: number, exam: { passRatio: number | null }) {
  if (exam.passRatio === null) return null;
  const line = Math.round(exam.passRatio * 100);
  return { line, met: percent >= line };
}

// For section and quiz scores and their bars, with the rounded percentage,
// against the level's pass line as a ratio (0.6). A mock total uses resultTone:
// 179 of 300 rounds to 60% and still fails.
export function scoreTone(
  percent: number,
  exam: { passRatio: number | null },
): ScoreTone {
  const mark = passMark(percent, exam);
  if (!mark) return unmarked;
  return mark.met ? passed : below;
}

// A pass verdict follows the exact score, not the rounded percentage.
export function verdictTone(hasPassed: boolean): ScoreTone {
  return hasPassed ? passed : below;
}

// A result badge: neutral when the level has no pass line.
export function resultTone(
  exam: { passScore: number | null },
  total: number,
): ScoreTone {
  const passed = passes(exam, total);
  return passed === null ? unmarked : verdictTone(passed);
}

// ui/NeuralOrb, for each thing it can be doing: the hues of its sparks (from the
// first, over so many degrees) and their saturation, and its lines and glow.
export const orbTones = {
  idle: { hue: [205, 65], sat: 85, edge: "128,116,224", glow: "164,148,255" },
  agent: { hue: [205, 68], sat: 85, edge: "130,115,226", glow: "164,142,255" },
  user: { hue: [168, 38], sat: 82, edge: "31,158,128", glow: "31,158,128" },
  recording: { hue: [348, 18], sat: 82, edge: "196,52,64", glow: "220,76,88" },
  thinking: {
    hue: [245, 25],
    sat: 80,
    edge: "130,115,226",
    glow: "130,170,255",
  },
  muted: { hue: [235, 0], sat: 18, edge: "140,136,162", glow: "145,140,170" },
  sleeping: {
    hue: [240, 0],
    sat: 14,
    edge: "145,140,168",
    glow: "165,160,188",
  },
  offline: { hue: [32, 14], sat: 85, edge: "180,140,95", glow: "235,165,65" },
} as const;

export type OrbMode = keyof typeof orbTones;
