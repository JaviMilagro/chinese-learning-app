import { selectable } from "../lib/levels";
import styles from "./LevelPicker.module.css";

// The app's level, among those the learner can pick (docs/code-standards.md §1).
// The browser's own list: keyboard, screen reader and phone come with it.
export function LevelPicker({
  highestUnlockedLevel,
  value,
  onChange,
}: {
  highestUnlockedLevel: number | null;
  value: number;
  onChange: (level: number) => void;
}) {
  return (
    <select
      className={styles.picker}
      aria-label="HSK level"
      value={value}
      onChange={(event) => {
        onChange(Number(event.target.value));
      }}
    >
      {selectable({ highestUnlockedLevel }).map(({ id, label }) => (
        <option key={id} value={id}>
          {label}
        </option>
      ))}
    </select>
  );
}
