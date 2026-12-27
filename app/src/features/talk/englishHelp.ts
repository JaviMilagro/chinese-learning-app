// How much English 小雅 offers (docs/talk-to-me.md §5.1). The level has its
// own choice until the learner makes one, which is kept on the device.

const KEY = "talk.englishHelp";

export const ENGLISH_HELP = [
  [
    "none",
    "None",
    "Mandarin only. If you pause, 小雅 (Xiǎoyǎ) slows down and rephrases simply.",
  ],
  [
    "stuck",
    "When stuck",
    "Mandarin first. Tap “I'm stuck” at any time for English help.",
  ],
  ["guided", "Guided", "Brief English cues alongside gentle Mandarin."],
] as const;

export type EnglishHelp = (typeof ENGLISH_HELP)[number][0];

const isHelp = (value: unknown): value is EnglishHelp =>
  ENGLISH_HELP.some(([id]) => id === value);

export function englishHelp(level: number): EnglishHelp {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    // Storage refused: the level's own.
  }
  if (isHelp(stored)) return stored;
  return level <= 2 ? "guided" : level <= 4 ? "stuck" : "none";
}

export function keepEnglishHelp(help: EnglishHelp) {
  try {
    localStorage.setItem(KEY, help);
  } catch {
    // Storage refused: it lasts while the screen does.
  }
}
