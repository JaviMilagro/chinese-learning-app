import styles from "./Chips.module.css";

// One choice of a row of filters. The screen says what the row does when it is
// too long, such as scroll sideways.
export function Chips({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: readonly (readonly [value: string | null, text: string])[];
  value: string | null;
  onPick: (value: string | null) => void;
}) {
  return (
    <div role="group" aria-label={label} className={styles.chips}>
      {options.map(([option, text]) => (
        <button
          key={option ?? ""}
          type="button"
          className={styles.chip}
          aria-pressed={option === value}
          onClick={() => {
            onPick(option);
          }}
        >
          {text}
        </button>
      ))}
    </div>
  );
}
