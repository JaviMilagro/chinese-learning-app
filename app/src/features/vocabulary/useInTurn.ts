// Clips one after the other. The first starts with the tap that asked; where the
// browser refuses one, the rest are dropped and the screen offers a tap.

import { useCallback, useEffect, useRef, useState } from "react";
import { useAudio } from "../../lib/audio";

export function useInTurn() {
  const { state, broken, play } = useAudio();
  const waiting = useRef<string[]>([]);
  const [refused, setRefused] = useState(false);

  const next = useCallback(
    async function go(): Promise<void> {
      const src = waiting.current.shift();
      if (src === undefined) return;
      const result = await play(src);
      if (result === "blocked") {
        waiting.current = [];
        setRefused(true);
      } else if (result === "failed") await go();
    },
    [play],
  );

  const playAll = useCallback(
    (sources: readonly string[]) => {
      setRefused(false);
      waiting.current = [...sources];
      void next();
    },
    [next],
  );

  useEffect(() => {
    if (state === "ended" || broken) void next();
  }, [state, broken, next]);

  return { playAll, refused };
}
