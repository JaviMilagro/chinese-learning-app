const MAX_NAME_LENGTH = 40;

// docs/account.md, Onboarding and Profile: trimmed, 1–40 characters. Returns the
// name to store, or null. Characters are counted as the database's char_length
// counts them: by code point.
export function validateDisplayName(input: string): string | null {
  const name = input.trim();
  const length = Array.from(name).length;
  return length >= 1 && length <= MAX_NAME_LENGTH ? name : null;
}

// The avatar letter: the first grapheme, so an emoji or a flag stays whole.
export function initialOf(name: string): string {
  const [first] = new Intl.Segmenter().segment(name.trim());
  return first?.segment ?? "";
}
