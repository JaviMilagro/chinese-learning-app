// The one line a crash leaves in the console, in place of React's own, for an
// error caught by a screen or one React recovered from. The error's name only: its message can quote what the learner wrote.
export function logCrash(error: unknown) {
  const name = error instanceof Error ? error.name : typeof error;
  console.error(`A screen crashed: ${name}`);
}
