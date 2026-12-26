// The dictionary's meanings as the preview shows them. Search still reads them
// whole.

// A note of how it is said, which is nothing without what is in its brackets.
const SAID = /^(Taiwan|colloquial|also) pr\. \[/;

const tidy = (meaning: string) =>
  meaning
    .replace(/\s*\[[^\]]*\]/g, "")
    // Traditional|simplified: the app teaches the simplified.
    .replace(/\p{Script=Han}+\|(?=\p{Script=Han})/gu, "")
    .replace(/\bsth\b/g, "something")
    .replace(/\bsb\b/g, "somebody");

export const shortMeanings = (meanings: readonly string[]): string[] =>
  meanings
    .filter((meaning) => !SAID.test(meaning))
    .map(tidy)
    .slice(0, 3);
