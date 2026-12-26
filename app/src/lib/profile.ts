export const MAX_NAME_LENGTH = 40;

// Not a space, a control or a character that draws nothing, such as U+200B.
const VISIBLE =
  /[^\p{White_Space}\p{Cc}\p{Cf}\p{Default_Ignorable_Code_Point}]/u;

export const isVisible = (text: string) => VISIBLE.test(text);

// docs/account.md, Onboarding and Profile: trimmed, 1–40 characters, at least one
// of them visible, and no control characters. A tab or line break in a pasted
// name counts as a space first. Returns the name to store, or null. Characters are
// counted as the database's char_length counts them: by code point.
export function validateDisplayName(input: string): string | null {
  const name = input.replace(/[\t\n\r]/g, " ").trim();
  const length = Array.from(name).length;
  const valid =
    length <= MAX_NAME_LENGTH && VISIBLE.test(name) && !/\p{Cc}/u.test(name);
  return valid ? name : null;
}

// The avatar letter: the first visible grapheme, so an emoji or a flag stays
// whole, in upper case (docs/account.md, edge cases).
export function initialOf(name: string): string {
  for (const { segment } of new Intl.Segmenter().segment(name))
    if (VISIBLE.test(segment)) return segment.toUpperCase();
  return "";
}
