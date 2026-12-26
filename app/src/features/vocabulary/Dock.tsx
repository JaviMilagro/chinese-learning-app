// The buttons under a long list: in view however long it is, as the prototypes
// keep them (docs/vocabulary.md 5.1, 5.2, 5.4 and 5.6). On a short screen, or
// with large text, they stand at the end of the page instead, so that they
// never hide the list.

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import shared from "./vocabulary.module.css";

const SHORTEST = 600;
// Twice the size of a button's words is 32px.
const LARGE = 24;
const GAP = 12;

export function Dock({ children }: { children: ReactNode }) {
  const dock = useRef<HTMLDivElement>(null);
  // How much of the screen the buttons take, while they stay in view.
  const [room, setRoom] = useState<number | null>(null);

  useLayoutEffect(() => {
    const element = dock.current;
    if (!element) return;
    const root = document.documentElement;
    const measure = () => {
      const button = element.querySelector("button");
      const fits =
        button !== null &&
        window.innerHeight >= SHORTEST &&
        !(parseFloat(getComputedStyle(button).fontSize) >= LARGE);
      const taken = fits ? element.offsetHeight + GAP : null;
      setRoom(taken);
      // A row reached by keyboard comes to rest above the buttons.
      root.style.scrollPaddingBottom =
        taken === null ? "" : `${String(taken + GAP)}px`;
    };
    measure();
    // Larger text makes the buttons themselves larger.
    const watch =
      typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    watch?.observe(element);
    window.addEventListener("resize", measure);
    return () => {
      watch?.disconnect();
      window.removeEventListener("resize", measure);
      root.style.scrollPaddingBottom = "";
    };
  }, []);

  return (
    <>
      {/* The end of the list scrolls up clear of them. */}
      {room !== null && <div style={{ height: room }} />}
      <div ref={dock} className={room === null ? shared.foot : shared.dock}>
        {children}
      </div>
    </>
  );
}
