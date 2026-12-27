import { useId, useState, type ReactNode } from "react";
import { Chevron } from "./Chevron";
import styles from "./Disclosure.module.css";

// A section that is closed until asked for (docs/code-standards.md §6.3).
export function Disclosure({
  label,
  count,
  note,
  plain = false,
  children,
}: {
  // The same open and closed, but for a missed picture question of a mock, whose
  // picture goes while it is open. Chinese in it is marked as such.
  label: ReactNode;
  count?: number;
  // Said under the label and its count, while closed too.
  note?: string;
  // No box, only a line on top: inside a card that already is one.
  plain?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className={plain ? styles.plain : styles.disclosure}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => {
          setOpen(!open);
        }}
      >
        <span className={styles.label}>
          {label}{" "}
          {count !== undefined && <span className={styles.count}>{count}</span>}
          {note !== undefined && <span className={styles.note}>{note}</span>}
        </span>
        <Chevron className={styles.chevron} />
      </button>
      <div id={panel} className={styles.panel} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
