// Clips one after the other. The first starts with the tap that asked; where the
// browser refuses one, the rest are dropped and the screen offers a tap. Which
// ones have begun to sound, and which could not be played, is kept for the
// screen to show.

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
      // Asked for again, they have not failed. With none of them among the
      // failed the set is the same one: nothing has newly failed.
      setFailed((set) =>
        sources.some((src) => set.has(src))
          ? new Set([...set].filter((src) => !sources.includes(src)))
          : set,
      );
      waiting.current = [...sources];
      void next();
    },
    [next],
  );

  useEffect(() => {
    // One that breaks after it began to sound.
    if (broken) setFailed((set) => including(set, current.current));
    if (state === "ended" || broken) void next();
  }, [state, broken, next]);

  return { playAll, refused, playing, heard, failed };
}
