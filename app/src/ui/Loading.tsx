import { useEffect, useState } from "react";
import { Reload } from "./Reload";

// A request that hangs never ends, so a long wait offers a way out
// (docs/contracts/app.md, Screens).
export const SLOW_MS = 10_000;

export function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSlow(true);
    }, SLOW_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return slow ? (
    <Reload>This is taking a long time.</Reload>
  ) : (
    <p role="status">Loading…</p>
  );
}
