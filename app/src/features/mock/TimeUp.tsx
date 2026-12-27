// What the screen after a section says when the clock ended it, not the learner
// (docs/test-me.md §6). It is read out once, as it appears.

import { Notice } from "../../ui/focus";
import styles from "./mock.module.css";

export const TimeUp = () => (
  <Notice className={styles.note}>
    Time’s up. Your answers were handed in.
  </Notice>
);
