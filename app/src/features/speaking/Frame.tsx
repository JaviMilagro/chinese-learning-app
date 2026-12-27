// A screen of HSK Speaking outside its three parts: the header and one card.

import type { ReactNode } from "react";
import { sectionVariables } from "../../lib/theme";
import { ScreenHeader } from "../../ui/ScreenHeader";
import styles from "./speaking.module.css";

export function Frame({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: ReactNode;
}) {
  return (
    <main className={styles.page} style={sectionVariables("writing")}>
      <ScreenHeader title={title} backLabel="Back to Test Me" onBack={onBack} />
      <section className={styles.card}>{children}</section>
    </main>
  );
}
