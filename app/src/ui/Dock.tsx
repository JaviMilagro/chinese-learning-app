// The buttons under a long list, in view as the prototypes keep them
// (docs/vocabulary.md 5.1, 5.2, 5.4 and 5.6, and Writing's lists).

import type { ReactNode } from "react";
import styles from "./Dock.module.css";

export const Dock = ({
  long,
  children,
}: {
  // What is above is long, where it is not a list of this file's kind.
  long?: boolean;
  children: ReactNode;
}) => (
  <div className={styles.dock} data-dock data-long={long || undefined}>
    {children}
  </div>
);
