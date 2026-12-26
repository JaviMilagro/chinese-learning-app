import { validateDisplayName } from "../../lib/profile";

// A name as typed or pasted: a tab or line break counts as a space.
export const typedName = (input: string) =>
  validateDisplayName(input.replace(/\p{Cc}/gu, " "));
