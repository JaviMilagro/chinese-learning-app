import { BackButton } from "./BackButton";
import styles from "./Header.module.css";

export function ProgressHeader({
  label,
  current,
  total,
  backLabel,
  onBack,
}: {
  // The step, such as "TRACE · HSK 2".
  label: string;
  current: number;
  total: number;
  backLabel: string;
  onBack: () => void;
}) {
  return (
    <header className={styles.header}>
      <BackButton label={backLabel} onClick={onBack} />
      <div className={styles.middle}>
        <div className={styles.step}>
          <span>{label}</span>
          <span className={styles.count}>
            {current} / {total}
          </span>
        </div>
        <progress
          className={styles.bar}
          aria-label={label}
          value={current}
          max={total}
        />
      </div>
    </header>
  );
}
