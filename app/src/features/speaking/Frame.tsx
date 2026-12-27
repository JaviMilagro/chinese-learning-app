// A screen of HSK Speaking outside its three parts: the header over one card, or
// over cards of its own.

import type { ReactNode } from "react";
import { sectionVariables } from "../../lib/theme";
import { ScreenHeader } from "../../ui/ScreenHeader";
import styles from "./speaking.module.css";

export function Frame({
  title,
  onBack,
  bare = false,
  children,
}: {
  title: string;
  onBack: () => void;
  // The children are cards of their own.
  bare?: boolean;
  children: ReactNode;
}) {
  return (
    <main className={styles.page} style={sectionVariables("writing")}>
      <ScreenHeader title={title} backLabel="Back to Test Me" onBack={onBack} />
      {bare ? children : <section className={styles.card}>{children}</section>}
    </main>
  );
}
