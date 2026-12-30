import { useLayoutEffect, useState, type RefObject } from "react";
import { mostRows } from "../../lib/sentences";

// The height the box for the answer needs for the longest arrangement of the
// tiles, measured on the words still offered, whose places keep their size. So
// the box never grows, and the words under it never move under a finger.
export function useRoom(
  box: RefObject<HTMLElement | null>,
  words: RefObject<HTMLElement | null>,
) {
  const [room, setRoom] = useState(0);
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
      setRoom(
        Math.ceil(rows * height + (rows - 1) * px(style.rowGap) + around),
      );
    };
    measure();
    // A turned phone, larger text, or a part of the Chinese font that arrives.
    const sizes =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(measure);
    sizes?.observe(answer);
    sizes?.observe(pool);
    const fonts = "fonts" in document ? document.fonts : undefined;
    fonts?.addEventListener("loadingdone", measure);
    return () => {
      sizes?.disconnect();
      fonts?.removeEventListener("loadingdone", measure);
    };
  }, [box, words]);
  return room;
}
