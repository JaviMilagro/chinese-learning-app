import type { ReactNode } from "react";
import { sectionVariables } from "../lib/theme";
import styles from "./SectionBackground.module.css";

const GLYPH = { writing: "写", vocabulary: "词" };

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
        <span aria-hidden="true" lang="zh-CN" className={styles[section]}>
          {GLYPH[section]}
        </span>
        {children}
      </div>
    </div>
  );
}
