// What onboarding says about the levels it offers (docs/account.md §6).

const LEVEL_TEXT: Record<number, { band: string; canDo: string }> = {
  1: {
    band: "Beginner",
    canDo:
      "You can greet people, introduce yourself, and handle basic daily phrases.",
  },
  2: {
    band: "Elementary",
    canDo:
      "You can talk about daily routines, plans and travel, and ask simple questions.",
  },
  3: {
    band: "Lower intermediate",
    canDo:
      "You can hold everyday conversations, share opinions, and travel independently.",
  },
};

// A level that can be picked without its words is a mistake, not a blank card.
export function levelText(level: number) {
  const text = LEVEL_TEXT[level];
  if (!text) throw new Error(`No onboarding text for level ${String(level)}`);
  return text;
}
