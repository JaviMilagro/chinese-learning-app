import styles from "./Chevron.module.css";

// The arrow of what opens: down when closed.
export function Chevron({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={[styles.chevron, className].filter(Boolean).join(" ")}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

// The arrow of what leads on.
export function ChevronRight({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={[styles.right, className].filter(Boolean).join(" ")}
    >
      <path d="M9 5l7 7-7 7" />
    </svg>
  );
}
