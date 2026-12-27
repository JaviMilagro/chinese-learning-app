// When a day's limit ends, in words. The limits follow UTC
// (docs/contracts/api.md, rule 4): the next day starts at its midnight, which
// on the learner's clock is today or tomorrow.

import { clockTime } from "../../lib/format";

// `resetsAt` is the server's own word for it, where it gave one.
export function opensAgain(resetsAt?: string, now = new Date()): string {
  const at = new Date(
    resetsAt ??
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1),
  );
  const day = at.toDateString() === now.toDateString() ? "" : "tomorrow ";
  return `It opens again ${day}at ${clockTime(at.toISOString())}.`;
}
