// When the starters show (docs/talk-to-me.md §4.2): on the learner's turn in a
// free chat, at once before they have said anything, and after that once they
// have been silent for a while.

import { useEffect, useState } from "react";

const SILENCE_MS = 10_000;

export function useStarters({
  waiting,
  begun,
  heard,
}: {
  // A free chat, 小雅 has spoken last and the microphone is on.
  waiting: boolean;
  // The learner has said something, or taken a starter.
  begun: boolean;
  // Moves each time the learner's voice is heard.
  heard: number;
}) {
  // What the silence has been counted out for.
  const [quiet, setQuiet] = useState<number>();
  const atOnce = !begun && heard === 0;
  useEffect(() => {
    if (!waiting || atOnce) return;
    const timer = window.setTimeout(() => {
      setQuiet(heard);
    }, SILENCE_MS);
    return () => {
      window.clearTimeout(timer);
      setQuiet(undefined);
    };
  }, [waiting, atOnce, heard]);
  return waiting && (atOnce || quiet === heard);
}
