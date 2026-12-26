// The card under an answered question, green for right and coral for wrong.

import type { ReactNode } from "react";
import { answerTone, toneVariables } from "../lib/theme";
import styles from "./AnswerCard.module.css";

export function AnswerCard({
  correct,
  className = "",
  children,
}: {
  correct: boolean;
  // How the screen lays out what is in it.
  className?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div
      className={`${String(styles.card)} ${className}`}
      style={toneVariables(answerTone[correct ? "correct" : "wrong"])}
    >
      {children}
    </div>
  );
}

// The line of it that says how it went.
export const Verdict = ({ children }: { children: ReactNode }) => (
  <span className={styles.verdict}>{children}</span>
);
