// Keeps the current item of a strip that scrolls sideways in view
// (docs/listening.md §8). Only the strip scrolls, never the page, and its style
// says whether it glides there.

import {
  useEffect,
  useReducer,
  useRef,
  type KeyboardEvent,
  type TouchEvent,
} from "react";

// Half a pixel of rounding is not out of view.
const SLACK = 0.5;

// The keys that scroll a strip sideways.
const SCROLLS = new Set([
  "ArrowLeft",
  "ArrowRight",
  "Home",
  "End",
  "PageUp",
  "PageDown",
]);

function inView(box: Element, item: Element) {
  const { left, right } = box.getBoundingClientRect();
  const at = item.getBoundingClientRect();
  const middle = (at.left + at.right) / 2;
  return middle >= left && middle <= right;
}

// Starts the strip at the item, unless the whole of it shows already.
function bring(box: Element, item: Element) {
  const { left, right } = box.getBoundingClientRect();
  const at = item.getBoundingClientRect();
  const first = box.firstElementChild;
  if (first && (at.left < left - SLACK || at.right > right + SLACK))
    box.scrollLeft = at.left - first.getBoundingClientRect().left;
}

// `current` is the index of a child of the strip.
export function useFollowCurrent(current: number, sounding: boolean) {
  const strip = useRef<HTMLDivElement>(null);
  // Counts what the learner asked to hear.
  const [asked, ask] = useReducer((count: number) => count + 1, 0);
  const last = useRef<{
    current: number;
    sounding: boolean;
    asked: number;
  } | null>(null);
  const latest = useRef(current);
  // The item last brought, which may still be on its way. Null once a hand is
  // on the strip.
  const aimed = useRef<number | null>(null);
  // Whether a new size of the strip is to bring the item again: not once a
  // hand has scrolled it out of view.
  const following = useRef(true);
  const touched = useRef(false);

  useEffect(() => {
    latest.current = current;
    const box = strip.current;
    const item = box?.children[current];
    // Nothing moves under a finger.
    if (!box || !item || touched.current) return;
    const before = last.current;
    last.current = { current, sounding, asked };
    // A start of the sound, or a tap, brings it wherever the strip was left.
    if (before && before.asked === asked && (before.sounding || !sounding)) {
      if (before.current === current) return;
      // A learner who scrolled away from the line is left where they look.
      const left = box.children[before.current];
      if (aimed.current !== before.current && left && !inView(box, left))
        return;
    }
    aimed.current = current;
    following.current = true;
    bring(box, item);
  }, [current, sounding, asked]);

  // A turned phone can leave the item outside.
  useEffect(() => {
    const box = strip.current;
    if (!box || typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(() => {
      const item = box.children[latest.current];
      if (!item || touched.current || !following.current) return;
      aimed.current = latest.current;
      bring(box, item);
    });
    sizes.observe(box);
    return () => {
      sizes.disconnect();
    };
  }, []);

  const byHand = () => {
    aimed.current = null;
  };
  // Other fingers on the screen are not on the strip.
  const lifted = ({ currentTarget, touches }: TouchEvent) => {
    touched.current = Array.from(touches).some(({ target }) =>
      currentTarget.contains(target as Node),
    );
  };
  return {
    ask,
    strip: {
      ref: strip,
      onPointerDown: byHand,
      onWheel: byHand,
      // The keyboard moves the strip too. A tap focuses before it asks.
      onFocus: byHand,
      onKeyDown: ({ key }: KeyboardEvent) => {
        if (SCROLLS.has(key)) byHand();
      },
      onScroll: () => {
        const box = strip.current;
        const item = box?.children[latest.current];
        // Not the strip's own glide.
        if (box && item && aimed.current === null)
          following.current = inView(box, item);
      },
      onTouchStart: () => {
        touched.current = true;
        byHand();
      },
      onTouchEnd: lifted,
      onTouchCancel: lifted,
    },
  };
}
