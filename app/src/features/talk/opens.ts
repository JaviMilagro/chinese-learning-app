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

// A start refused for a few minutes only: the server holds the time of a talk
// that never connected while it still can, 16 minutes. A day's limit that near
// its end reads as truly in the same words.
const SOON_MS = 20 * 60_000;

export function heldSays(resetsAt?: string): string | undefined {
  if (!resetsAt || Date.parse(resetsAt) - Date.now() > SOON_MS)
    return undefined;
  return `No talk can be started just now. Try again after ${clockTime(resetsAt)}.`;
}
