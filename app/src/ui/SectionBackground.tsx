import type { ReactNode } from "react";
import { sectionVariables } from "../lib/theme";
import styles from "./SectionBackground.module.css";

const GLYPH = { writing: "写", vocabulary: "词" };

// Writing's character stands on a practice grid.
const PracticeGrid = () => (
  <svg aria-hidden="true" viewBox="0 0 124 124" className={styles.grid}>
    <rect x="2" y="2" width="120" height="120" rx="6" />
    <path d="M62 2V122M2 62H122" />
    <path d="M2 2L122 122M122 2L2 122" />
  </svg>
);

// Vocabulary's card has another behind it.
const SecondCard = () => <span aria-hidden="true" className={styles.behind} />;

// The page of a section's screen: its gradient, its colours for everything
// inside, and the large character behind.
export function SectionBackground({
  section,
  children,
}: {
  section: keyof typeof GLYPH;
  children: ReactNode;
}) {
  return (
    <div className={styles.page} style={sectionVariables(section)}>
      <div className={styles.column}>
        {section === "writing" ? <PracticeGrid /> : <SecondCard />}
        <span aria-hidden="true" lang="zh-CN" className={styles[section]}>
          {GLYPH[section]}
        </span>
        {children}
      </div>
    </div>
  );
}
