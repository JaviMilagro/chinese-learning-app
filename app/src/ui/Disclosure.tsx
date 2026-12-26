import { useId, useState, type ReactNode } from "react";
import { Chevron } from "./Chevron";
import styles from "./Disclosure.module.css";

// A section that is closed until asked for (docs/code-standards.md §6.3).
export function Disclosure({
  label,
  count,
  children,
}: {
  // The same open and closed. Chinese in it is marked as such.
  label: ReactNode;
  count?: number;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <div className={styles.disclosure}>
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
        </span>
        <Chevron className={styles.chevron} />
      </button>
      <div id={panel} className={styles.panel} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
