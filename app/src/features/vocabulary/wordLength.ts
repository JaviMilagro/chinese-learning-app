// For `data-length`, which sizes a long word down (learn.module.css).
export const wordLength = (word: string) => Math.min(word.length, 4);

// A word of one character is not taken apart: that would only repeat its card
// (docs/vocabulary.md 5.2 and 5.3).
export const hasParts = ({ parts }: { parts: readonly unknown[] }) =>
  parts.length > 1;
