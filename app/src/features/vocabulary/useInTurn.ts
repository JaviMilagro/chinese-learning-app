// Clips one after the other. The first starts with the tap that asked; where the
// browser refuses one, the rest are dropped and the screen offers a tap. Which
// ones have begun to sound, have sounded to their end and could not be played
// is kept for the screen to show.

import { useCallback, useEffect, useRef, useState } from "react";
import { useAudio } from "../../lib/audio";

const NONE: ReadonlySet<string> = new Set();
const including = (set: ReadonlySet<string>, src: string) =>
  new Set([...set, src]);

export function useInTurn() {
  const { state, broken, playing, play } = useAudio();
  const waiting = useRef<string[]>([]);
  const current = useRef("");
  const [refused, setRefused] = useState(false);
  const [heard, setHeard] = useState(NONE);
  const [failed, setFailed] = useState(NONE);
  const [ended, setEnded] = useState(NONE);

  const next = useCallback(
    async function go(): Promise<void> {
      const src = waiting.current.shift();
      if (src === undefined) return;
      current.current = src;
      const result = await play(src);
      if (result === "played") setHeard((set) => including(set, src));
      else if (result === "blocked") {
        waiting.current = [];
        setRefused(true);
      } else if (result === "failed") {
        setFailed((set) => including(set, src));
        await go();
      }
    },
    [play],
  );

  const playAll = useCallback(
    (sources: readonly string[]) => {
      setRefused(false);
      // Asked for again, they have neither failed nor ended. With none of them
      // in a set it is the same one: nothing has newly failed.
      const others = (set: ReadonlySet<string>) =>
        sources.some((src) => set.has(src))
          ? new Set([...set].filter((src) => !sources.includes(src)))
          : set;
      setFailed(others);
      setEnded(others);
      waiting.current = [...sources];
      void next();
    },
    [next],
  );

  useEffect(() => {
    // One that breaks after it began to sound.
    if (broken) setFailed((set) => including(set, current.current));
    if (state === "ended") setEnded((set) => including(set, current.current));
    if (state === "ended" || broken) void next();
  }, [state, broken, next]);

  return { playAll, refused, playing, heard, ended, failed };
}
