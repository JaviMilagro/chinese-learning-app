import styles from "./Header.module.css";
import { HeaderRow, type HeaderProps } from "./HeaderRow";

// It has no heading: the screen under it gives the one level-one heading that
// every screen needs.
export function ProgressHeader({
  label,
  current,
  total,
  count = `${String(current)} / ${String(total)}`,
  ...row
}: HeaderProps & {
  // The step, such as "TRACE · HSK 2".
  label: string;
  current: number;
  total: number;
  // What is written beside the bar, such as "11-15 / 60".
  count?: string;
}) {
  return (
    <HeaderRow {...row}>
      <div className={styles.step}>
        <span>{label}</span>
        <span className={styles.count}>{count}</span>
      </div>
      <progress
        className={styles.bar}
        aria-label={label}
        value={current}
        max={total}
      />
    </HeaderRow>
  );
}
