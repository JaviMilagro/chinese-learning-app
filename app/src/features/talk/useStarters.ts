// When the starters show (docs/talk-to-me.md §4.2): on the learner's turn in a
// free chat, at once before they have said anything, and after that once they
// have been silent for a while.

import { useEffect, useState } from "react";

const SILENCE_MS = 10_000;

export function useStarters({
  waiting,
  begun,
  heard,
  picked,
  line,
}: {
  // A free chat, 小雅 has spoken last and the microphone is on.
  waiting: boolean;
  // The learner has said something, or taken a starter.
  begun: boolean;
  // Moves each time the learner's voice is heard.
  heard: number;
  // Moves each time a starter is taken.
  picked: number;
  // The newest line: the silence is counted from it.
  line: number;
}) {
  // What the silence has been counted out for.
  const [quiet, setQuiet] = useState<string>();
  // A voice while 小雅 is at her line, or noise, is not the learner's turn.
  const [voice, setVoice] = useState({ heard, mine: false });
  if (voice.heard !== heard) setVoice({ heard, mine: voice.mine || waiting });
  const atOnce = !begun && !voice.mine;
  const since = `${String(heard)} ${String(picked)} ${String(line)}`;
  useEffect(() => {
    if (!waiting || atOnce) return;
    const timer = window.setTimeout(() => {
      setQuiet(since);
    }, SILENCE_MS);
    return () => {
      window.clearTimeout(timer);
      setQuiet(undefined);
    };
  }, [waiting, atOnce, since]);
  return waiting && (atOnce || quiet === since);
}
