// A card that is one row: an icon in its tile, a title over a line of text, and
// the way on. Without `to` there is nowhere to go, and it is a plain card.

import type { ReactNode } from "react";
import { Link } from "react-router";
import { ChevronRight } from "./Chevron";
import styles from "./CardLink.module.css";

export function CardLink({
  to,
  icon,
  title,
  text,
  trailing,
}: {
  to?: string | undefined;
  icon: ReactNode;
  title: string;
  text: string;
  // Before the arrow, such as how many wait.
  trailing?: ReactNode;
}) {
  const inside = (
    <>
      <span className={styles.icon}>{icon}</span>
      <span className={styles.body}>
        <span className={styles.text}>
          <strong>{title}</strong> <span>{text}</span>
        </span>
        {trailing}
      </span>
    </>
  );
  return to === undefined ? (
    <div className={styles.card}>{inside}</div>
  ) : (
    <Link to={to} className={styles.card}>
      {inside}
      <ChevronRight className={styles.arrow} />
    </Link>
  );
}
