// A list whose rows open their word card, and that comes back where it was left
// (docs/vocabulary.md 5.1).

import { useCallback, useEffect, useRef } from "react";
import {
  NavigationType,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router";

// The row each visit of a list was left from, and how far down the screen it
// was. A distance down the page would miss: rows not drawn yet have a guessed
// height.
const leftAt = new Map<string, { id: string; top: number }>();

// For a list left by something other than a row: coming back to that visit,
// it stays where the learner is.
export const forgetRow = (key: string) => {
  leftAt.delete(key);
};

const rowOf = (list: HTMLUListElement | null, id: string) =>
  Array.from(list?.children ?? []).find(
    (row) => row.getAttribute("data-word") === id,
  );

// Give `list` to the list, and `data-word` with its id to each row.
export function useWordList() {
  const navigate = useNavigate();
  const { key } = useLocation();
  const action = useNavigationType();
  const list = useRef<HTMLUListElement>(null);
  // Come to by Back, forward or a reload: there is a place to find, which
  // after a reload only the browser still has.
  const returning = action === NavigationType.Pop;
  // After the header's focus, which scrolls to the top.
  useEffect(() => {
    const left = leftAt.get(key);
    if (action !== NavigationType.Pop || !left) return;
    const row = rowOf(list.current, left.id);
    if (!row) return;
    // The rows that come near are drawn a frame later and move this one.
    let frames = 10;
    let next = 0;
    const settle = () => {
      scrollBy(0, row.getBoundingClientRect().top - left.top);
      if (--frames > 0) next = requestAnimationFrame(settle);
    };
    settle();
    return () => {
      cancelAnimationFrame(next);
    };
  }, [action, key]);
  // Read when a row is tapped: the rows are not redrawn for a new address.
  const here = useRef({ key, navigate });
  useEffect(() => {
    here.current = { key, navigate };
  }, [key, navigate]);
  const open = useCallback((id: string, from?: "saved") => {
    const top = rowOf(list.current, id)?.getBoundingClientRect().top ?? 0;
    leftAt.set(here.current.key, { id, top });
    const query = new URLSearchParams({ word: id, ...(from && { from }) });
    void here.current.navigate(`/vocabulary/learn?${String(query)}`);
  }, []);
  return { list, open, returning };
}
