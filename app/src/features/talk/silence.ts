// A talk the learner has walked away from (docs/talk-to-me.md §8, "The learner
// says nothing"): the app ends it, not the agent.

// Without a word of the learner's: said, then over.
const SAID_MS = 90_000;
const OVER_MS = 120_000;

// Counts from `start`, but for the time 小雅 speaks, which may be told before.
export function watchSilence(say: (soon: boolean) => void, over: () => void) {
  // Counted already, and since when it is counted now.
  let counted = 0;
  let since: number | undefined;
  let soon: number | undefined;
  let end: number | undefined;
  let started = false;
  let speaking = false;
  const rest = () => {
    window.clearTimeout(soon);
    window.clearTimeout(end);
    if (since !== undefined) counted += Date.now() - since;
    since = undefined;
  };
  const count = () => {
    if (!started || speaking || since !== undefined) return;
    since = Date.now();
    if (counted < SAID_MS)
      soon = window.setTimeout(() => {
        say(true);
      }, SAID_MS - counted);
    end = window.setTimeout(over, OVER_MS - counted);
  };
  return {
    start: () => {
      started = true;
      count();
    },
    speaking: (now: boolean) => {
      speaking = now;
      if (now) rest();
      else count();
    },
    // A turn of the learner's: it starts again.
    heard: () => {
      rest();
      counted = 0;
      say(false);
      count();
    },
    stop: () => {
      rest();
      started = false;
    },
  };
}
