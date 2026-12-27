// How much English 小雅 offers (docs/talk-to-me.md §5.1). The level has its
// own choice until the learner makes one, which is kept on the device.

import { byId, type HskLevel } from "../../lib/levels";

type EnglishHelp = HskLevel["recommendedHelp"];

export const ENGLISH_HELP: readonly (readonly [EnglishHelp, string, string])[] =
  [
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
  ];

// What was picked, or the level's own where nothing was.
export const englishHelp = (
  level: number,
  picked: string | null | undefined,
): EnglishHelp =>
  ENGLISH_HELP.find(([id]) => id === picked)?.[0] ??
  byId(level).recommendedHelp;
