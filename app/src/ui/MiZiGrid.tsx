// 米字格, the practice grid a character is written on: a square, its cross and
// its diagonals, in a box of 124 by 124. It can stand on its own or inside a
// drawing, and what is written on it goes inside.

import type { ReactNode } from "react";
import styles from "./MiZiGrid.module.css";

export function MiZiGrid({
  className,
  children,
}: {
  className?: string | undefined;
  children?: ReactNode;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 124 124"
      width="124"
      height="124"
      className={className}
    >
      <rect
        x="2"
        y="2"
        width="120"
        height="120"
        rx="6"
        className={styles.page}
      />
      <path d="M62 2V122M2 62H122" className={styles.cross} />
      <path d="M2 2L122 122M122 2L2 122" className={styles.diagonals} />
      {children}
    </svg>
  );
}
