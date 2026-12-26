// Icons of the Test Me screens, drawn as lines like the app's others.

import styles from "./icons.module.css";

export const Target = () => (
  <svg aria-hidden="true" viewBox="0 0 32 32" className={styles.target}>
    <circle cx="16" cy="16" r="13" />
    <circle cx="16" cy="16" r="8" />
    <circle cx="16" cy="16" r="3" />
  </svg>
);
