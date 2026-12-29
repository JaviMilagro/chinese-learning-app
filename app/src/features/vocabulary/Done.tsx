// The head of a finished session: a tick in a circle, and what was done.

import type { ReactNode, Ref } from "react";
import { statusTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { Dock } from "../../ui/Dock";
import { tapCounts } from "../../lib/once";
import styles from "./learn.module.css";

export function Done({
  heading,
  children,
}: {
  heading: Ref<HTMLHeadingElement>;
  children: ReactNode;
}) {
  return (
    <div className={styles.done}>
      <span className={styles.tick} style={toneVariables(statusTone.mastered)}>
        <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.tickIcon}>
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </svg>
      </span>
      <div>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          Well done!
        </h1>
        <p className={styles.english}>{children}</p>
      </div>
    </div>
  );
}

// The words a session or a round was about, in one card.
export function WordList({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className={styles.listCard}>
      <h2 className={styles.learnedTitle}>{title}</h2>
      <ul className={styles.rows}>{children}</ul>
    </section>
  );
}

// The buttons of a summary: the way back first, then what else it offers.
export function Leave({
  onDone,
  children,
}: {
  onDone: () => void;
  children: ReactNode;
}) {
  return (
    <Dock>
      {/* The second tap of a double tap on the last answer lands here. */}
      <Button
        onClick={(clicks) => {
          if (tapCounts(clicks)) onDone();
        }}
      >
        Back to Vocabulary
      </Button>
      {children}
    </Dock>
  );
}
