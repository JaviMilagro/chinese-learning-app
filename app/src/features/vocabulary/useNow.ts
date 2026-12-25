import { useEffect, useState } from "react";

// The time that statuses and due dates are told by. Taken again when `data`
// changes, when the app is seen again and when the day turns.
export function useNow(data: unknown): Date {
  const [taken, setTaken] = useState(() => ({ data, now: new Date() }));
  if (taken.data !== data) setTaken({ data, now: new Date() });
  useEffect(() => {
    const take = () => {
      setTaken((old) => ({ data: old.data, now: new Date() }));
    };
    const seen = () => {
      if (document.visibilityState === "visible") take();
    };
    const midnight = new Date(taken.now);
    midnight.setHours(24, 0, 0, 0);
    const timer = setTimeout(take, midnight.getTime() - Date.now());
    document.addEventListener("visibilitychange", seen);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [taken.now]);
  return taken.now;
}
