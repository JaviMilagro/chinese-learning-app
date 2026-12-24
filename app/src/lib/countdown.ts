import { useCallback, useEffect, useSyncExternalStore } from "react";

// Kept outside the hook: a section has one deadline, and it expires once in the
// running app, however many screens show it.
const expired = new Set<number>();

export function remainingSeconds(deadline: number, now: number): number {
  if (!Number.isFinite(deadline))
    throw new Error(`deadline is not a time: ${String(deadline)}`);
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

// Seconds left to `deadline` (ms since the epoch), derived on a 1 s tick and
// never counted down, so it is right after the tab has slept. `onExpire` runs
// once for a deadline, as soon as some screen has a handler. docs/test-me.md §6.
export function useCountdown(deadline: number, onExpire?: () => void): number {
  const subscribe = useCallback(
    (notify: () => void) => {
      const timer = setInterval(() => {
        const left = remainingSeconds(deadline, Date.now());
        notify();
        if (left === 0) clearInterval(timer);
      }, 1000);
      return () => {
        clearInterval(timer);
      };
    },
    [deadline],
  );
  const remaining = useSyncExternalStore(subscribe, () =>
    remainingSeconds(deadline, Date.now()),
  );

  useEffect(() => {
    if (remaining > 0 || !onExpire || expired.has(deadline)) return;
    expired.add(deadline);
    onExpire();
  }, [remaining, deadline, onExpire]);

  return remaining;
}
