import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

export function remainingSeconds(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

// Seconds left to `deadline` (ms since the epoch), derived on a 1 s tick and
// never counted down, so it is right after the tab has slept. `onExpire` runs
// once for a deadline. docs/test-me.md §6.
export function useCountdown(deadline: number, onExpire?: () => void): number {
  const subscribe = useCallback(
    (notify: () => void) => {
      const timer = setInterval(() => {
        notify();
        if (remainingSeconds(deadline, Date.now()) === 0) clearInterval(timer);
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

  const expired = useRef<number>(null);
  useEffect(() => {
    if (remaining > 0 || expired.current === deadline) return;
    expired.current = deadline;
    onExpire?.();
  }, [remaining, deadline, onExpire]);

  return remaining;
}
