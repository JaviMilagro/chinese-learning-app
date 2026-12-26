// Icons of the Vocabulary screens, drawn as lines like the app's others.

import { ChevronRight } from "../../ui/Chevron";
import styles from "./icons.module.css";

// The shared arrow, set into a line of text.
export const Chevron = () => <ChevronRight className={styles.chevron} />;

// Choices, one of them ticked.
export const QuizIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.quiz}>
    <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
    <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
    <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
    <path d="M14 17.5l2 2 4.5-4.5" />
  </svg>
);
