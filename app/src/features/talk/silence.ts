// A talk the learner has walked away from (docs/talk-to-me.md §8, "The learner
// says nothing"): the app ends it, not the agent.

// Without a word of the learner's: said, then over.
const SAID_MS = 90_000;
const OVER_MS = 120_000;

// Counts from `start`, but while something holds it, which may be told before.
// `say` is given when the talk will end, once that is near.
export function watchSilence(say: (endsAt?: number) => void, over: () => void) {
  // Counted already, and since when it is counted now.
  let counted = 0;
  let since: number | undefined;
  let soon: number | undefined;
  let end: number | undefined;
  let started = false;
  const held = { speaking: false, voice: false, away: false };
  const rest = () => {
    window.clearTimeout(soon);
    window.clearTimeout(end);
    // Held during the warning, it goes on from where that came: the 30 s it
    // says are left each time.
    if (since !== undefined)
      counted = Math.min(SAID_MS, counted + Date.now() - since);
    since = undefined;
  };
  const count = () => {
    if (!started || since !== undefined || Object.values(held).includes(true))
      return;
    since = Date.now();
    const endsAt = since + OVER_MS - counted;
    soon = window.setTimeout(() => {
      say(endsAt);
    }, SAID_MS - counted);
    end = window.setTimeout(over, OVER_MS - counted);
  };
  // The learner is there: it starts again.
  const heard = () => {
    rest();
    counted = 0;
    say();
    count();
  };
  return {
    start: () => {
      started = true;
      count();
    },
    // 小雅 speaks, the learner's voice is heard, or the link is away.
    hold: (why: keyof typeof held, now: boolean) => {
      // The room tells who speaks also when the learner's part has not changed.
      if (held[why] === now) return;
      held[why] = now;
      if (why === "voice") heard();
      else if (now) rest();
      else count();
    },
    heard,
    stop: () => {
      rest();
      started = false;
    },
  };
}
