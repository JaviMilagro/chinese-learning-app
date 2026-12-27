import { useEffect, useState } from "react";

// Whole seconds since `running` first held, and the last count once it ends.
// Read from the clock: a page in the background ticks late.
export function useElapsed(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    const from = Date.now();
    const timer = setInterval(() => {
      setSeconds(Math.floor((Date.now() - from) / 1000));
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [running]);
  return seconds;
}
