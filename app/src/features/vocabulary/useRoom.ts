import { useLayoutEffect, type RefObject } from "react";
import { mostRows } from "../../lib/sentences";

// Gives the box for the answer the height of the longest arrangement of the
// tiles, measured on the words still offered, whose places keep their size. So
// the box never grows, and the words under it never move under a finger. It is
// written on the box itself: as state, set after every render, it could loop.
export function useRoom(
  box: RefObject<HTMLElement | null>,
  words: RefObject<HTMLElement | null>,
) {
  useLayoutEffect(() => {
    const answer = box.current;
    const pool = words.current;
    if (!answer || !pool) return;
    const measure = () => {
      const tiles = [...pool.children].map((tile) =>
        tile.getBoundingClientRect(),
      );
      const style = getComputedStyle(answer);
      const px = (value: string) => parseFloat(value) || 0;
      const inner =
        answer.clientWidth - px(style.paddingLeft) - px(style.paddingRight);
      const rows = mostRows(
        tiles.map((tile) => tile.width),
        inner,
        px(style.columnGap),
      );
      const height = Math.max(0, ...tiles.map((tile) => tile.height));
      const around = [
        style.paddingTop,
        style.paddingBottom,
        style.borderTopWidth,
        style.borderBottomWidth,
      ].reduce((sum, value) => sum + px(value), 0);
      const room = rows * height + (rows - 1) * px(style.rowGap) + around;
      // A hundredth off, so that a sum of fractions does not add a pixel.
      answer.style.setProperty("--room", `${String(Math.ceil(room - 0.01))}px`);
    };
    measure();
    // A turned phone changes the words' width; a part of the Chinese font that
    // arrives, or text that grows, a word. A placed word leaves another element
    // behind, so they are watched anew after each render. Not the box, whose
    // height is what is written here.
    if (typeof ResizeObserver === "undefined") return;
    const sizes = new ResizeObserver(measure);
    for (const element of [pool, ...pool.children]) sizes.observe(element);
    return () => {
      sizes.disconnect();
    };
  });
}
