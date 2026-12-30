// Rows of clips: a title, its mark, and a length. A topic's and Hear again's
// (docs/listening.md §3).

import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { statusTone, toneVariables } from "../../lib/theme";
import { clipAddress, type Clip } from "./clips";
import { Check, Missed, Play } from "./icons";
import { isMissed } from "./next";
import type { Origin } from "./origin";
import type { Shelf } from "./useShelf";
import styles from "./rows.module.css";

export function ClipRows({
  label,
  clips,
  shelf,
  from,
  first,
  allUpTo = first,
  end,
}: {
  label: string;
  clips: readonly Clip[];
  shelf: Shelf;
  from: Origin;
  // Rows shown at first, and the most that are all shown without a button.
  first: number;
  allUpTo?: number;
  // What a row ends with, such as its length.
  end: (clip: Clip) => string;
}) {
  const { rows, finished, stored } = shelf;
  const [count, setCount] = useState(first);
  const heard = new Set(rows.map((row) => row.itemKey));
  const byKey = new Map(rows.map((row) => [row.itemKey, row]));
  const shown = clips.length <= allUpTo ? clips : clips.slice(0, count);
  // The first row that Show more brought takes the focus.
  const list = useRef<HTMLUListElement>(null);
  const brought = useRef<number | null>(null);
  useEffect(() => {
    if (brought.current === null) return;
    const row = list.current?.children[brought.current];
    const at = row?.firstElementChild;
    if (at instanceof HTMLElement) at.focus();
    brought.current = null;
  }, [count]);

  return (
    <>
      <ul ref={list} className={styles.rows} aria-label={label}>
        {shown.map((clip) => {
          const opens = stored === null || stored.has(clip.id);
          const inside = (
            <>
              <span className={styles.title}>{clip.titleEn}</span>{" "}
              <span className={styles.end}>
                {isMissed(clip.id, byKey, finished) ? (
                  <span
                    className={styles.missed}
                    style={toneVariables(statusTone.mistake)}
                  >
                    <Missed />
                    Missed
                  </span>
                ) : (
                  heard.has(clip.id) && (
                    <span className={styles.heard}>
                      <Check />
                      <span className={styles.unseen}>Heard</span>
                    </span>
                  )
                )}{" "}
                <span className={styles.length}>
                  {opens ? end(clip) : "Needs connection"}
                </span>
                {opens && (
                  <span className={styles.play}>
                    <Play />
                  </span>
                )}
              </span>
            </>
          );
          return (
            <li key={clip.id}>
              {opens ? (
                <Link
                  to={clipAddress(clip.id)}
                  state={from}
                  className={styles.row}
                >
                  {inside}
                </Link>
              ) : (
                <div className={styles.row} data-away tabIndex={-1}>
                  {inside}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {shown.length < clips.length && (
        <button
          type="button"
          className={styles.more}
          onClick={() => {
            brought.current = count;
            setCount(count + 10);
          }}
        >
          Show more
        </button>
      )}
    </>
  );
}
