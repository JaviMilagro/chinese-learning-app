import { useEffect } from "react";

const place = () => (history.state as { idx?: number } | null)?.idx ?? 0;

// While `held`, Back leaves the learner where they are: the router, which hears
// it after this, is not told, and the history is put back.
export function useHeldBack(held: boolean) {
  useEffect(() => {
    if (!held) return;
    const here = place();
    const stay = (event: PopStateEvent) => {
      event.stopImmediatePropagation();
      if (place() !== here) history.go(here - place());
    };
    addEventListener("popstate", stay, { capture: true });
    return () => {
      removeEventListener("popstate", stay, { capture: true });
    };
  }, [held]);
}
