// A card that is one row: an icon in its tile, a title over a line of text, and
// the way on. Without `to` there is nowhere to go, and it is a plain card. With
// `tone` the tile takes that colour.

import type { ReactNode } from "react";
import { Link } from "react-router";
import { toneVariables, type Tone } from "../lib/theme";
import { ChevronRight } from "./Chevron";
import styles from "./CardLink.module.css";

export function CardLink({
  to,
  state,
  icon,
  title,
  text,
  trailing,
  tone,
  className,
  ...marks
}: {
  to?: string | undefined;
  // What the history entry it leads to is given.
  state?: unknown;
  icon: ReactNode;
  // Words, and what stands beside them, such as a count.
  title: ReactNode;
  text: string;
  // Before the arrow, such as how many wait.
  trailing?: ReactNode;
  tone?: Tone;
  // The screen's own, such as an edge in the section's colour.
  className?: string | undefined;
  // For a screen's test to find the card by.
  [mark: `data-${string}`]: boolean;
}) {
  const card = className ? `${String(styles.card)} ${className}` : styles.card;
  const inside = (
    <>
      <span
        className={tone ? styles.toned : styles.icon}
        style={tone && toneVariables(tone)}
      >
        {icon}
      </span>
      <span className={styles.body}>
        <span className={styles.text}>
          <strong>{title}</strong> <span>{text}</span>
        </span>
        {trailing}
      </span>
    </>
  );
  return to === undefined ? (
    <div className={card} {...marks}>
      {inside}
    </div>
  ) : (
    <Link to={to} state={state} className={card} {...marks}>
      {inside}
      <ChevronRight className={styles.arrow} />
    </Link>
  );
}
