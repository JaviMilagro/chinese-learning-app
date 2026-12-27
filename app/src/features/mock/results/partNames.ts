// What a part of a mock asks, in plain English, by level and part id
// (docs/test-me.md §2.1, §3.2). Writing has no parts here: it is shown as one
// score, since the server counts only the parts marked without the AI.

const NAMES: Record<number, Record<string, string>> = {
  1: {
    L1: "Listening · pictures",
    L2: "Listening · replies",
    L3: "Listening · picture match",
    L4: "Listening · dialogues",
    R1: "Reading · pictures",
    R2: "Reading · replies",
    R3: "Reading · word bank",
    R4: "Reading · ★ questions",
  },
  2: {
    L1: "Listening · pictures",
    L2: "Listening · picture match",
    L3: "Listening · dialogues",
    R1: "Reading · pictures",
    R2: "Reading · word bank",
    R3: "Reading · replies",
    R4: "Reading · ★ questions",
  },
  3: {
    L1: "Listening · picture match",
    L2: "Listening · dialogues",
    L3: "Listening · talks",
    R1: "Reading · replies",
    R2: "Reading · word bank",
    R3: "Reading · ★ questions",
  },
};

export const SECTIONS: Record<string, string> = {
  L: "Listening",
  R: "Reading",
  W: "Writing",
};

// HSK 4 and above have no paper yet, so a part of theirs is named by its
// section, the first letter of its id.
export const partName = (level: number, id: string) =>
  NAMES[level]?.[id] ?? SECTIONS[id.charAt(0)] ?? id;
