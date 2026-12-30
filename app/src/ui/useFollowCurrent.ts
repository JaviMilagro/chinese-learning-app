// Keeps the current item of a strip that scrolls sideways in view
// (docs/listening.md §8). Only the strip scrolls, never the page, and its style
// says whether it glides there.

import { useEffect, useReducer, useRef } from "react";

// Half a pixel of rounding is not out of view.
const SLACK = 0.5;

function inView(box: Element, item: Element) {
  const { left, right } = box.getBoundingClientRect();
  const at = item.getBoundingClientRect();
  const middle = (at.left + at.right) / 2;
  return middle >= left && middle <= right;
}

// Starts the strip at the item, unless the whole of it shows already.
function bring(box: Element, item: Element, first: Element) {
  const { left, right } = box.getBoundingClientRect();
  const at = item.getBoundingClientRect();
  if (at.left < left - SLACK || at.right > right + SLACK)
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
  // The item last brought, which may still be on its way. Null once a hand is
  // on the strip.
  const aimed = useRef<number | null>(null);
  const touched = useRef(false);

  useEffect(() => {
    const box = strip.current;
    const item = box?.children[current];
    const first = box?.firstElementChild;
    // Nothing moves under a finger.
    if (!box || !item || !first || touched.current) return;
    const before = last.current;
    last.current = { current, sounding, asked };
    // A start of the sound, or a tap, brings it wherever the strip was left.
    if (before && before.asked === asked && (before.sounding || !sounding)) {
      if (before.current === current) return;
      // A learner who scrolled away from the line is left where they look.
      const left = box.children[before.current];
      if (aimed.current !== before.current && left && !inView(box, left)) {
        aimed.current = null;
        return;
      }
    }
    aimed.current = current;
    bring(box, item, first);
  }, [current, sounding, asked]);

  const byHand = () => {
    aimed.current = null;
  };
  const lifted = ({ touches }: { touches: { length: number } }) => {
    touched.current = touches.length > 0;
  };
  return {
    ask,
    strip: {
      ref: strip,
      onPointerDown: byHand,
      onWheel: byHand,
      onTouchStart: () => {
        touched.current = true;
        byHand();
      },
      onTouchEnd: lifted,
      onTouchCancel: lifted,
    },
  };
}
