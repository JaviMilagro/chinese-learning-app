import type { ReactNode } from "react";
import { BackButton } from "./BackButton";
import styles from "./Header.module.css";

export function ScreenHeader({
  label,
  title,
  backLabel,
  onBack,
  trailing,
}: {
  // The section's name in Chinese with its pinyin, above the title.
  label?: string;
  title: string;
  backLabel: string;
  onBack: () => void;
  trailing?: ReactNode;
}) {
  return (
    <header className={styles.header}>
      <BackButton label={backLabel} onClick={onBack} />
      <div className={styles.middle}>
        {label && (
          <span lang="zh-CN" className={styles.label}>
            {label}
          </span>
        )}
        <h1 className={styles.title}>{title}</h1>
      </div>
      {trailing}
    </header>
  );
}
