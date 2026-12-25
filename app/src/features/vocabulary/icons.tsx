// Icons of the Vocabulary screens, drawn as lines like the app's others.

import styles from "./icons.module.css";

export const Chevron = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.chevron}>
    <path d="M9 5l7 7-7 7" />
  </svg>
);

// Choices, one of them ticked.
export const QuizIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className={styles.quiz}>
    <rect x="3" y="3" width="7.5" height="7.5" rx="2" />
    <rect x="13.5" y="3" width="7.5" height="7.5" rx="2" />
    <rect x="3" y="13.5" width="7.5" height="7.5" rx="2" />
    <path d="M14 17.5l2 2 4.5-4.5" />
  </svg>
);
