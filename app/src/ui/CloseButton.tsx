import styles from "./CloseButton.module.css";

// The cross: closes a sheet, dismisses a notice, clears a search.
export function CloseButton({
  label,
  className = "",
  onClick,
}: {
  label: string;
  // What its place changes about its look.
  className?: string | undefined;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`${String(styles.close)} ${className}`}
      aria-label={label}
      onClick={onClick}
    >
      <svg
        aria-hidden="true"
        width="15"
        height="15"
        viewBox="0 0 24 24"
        className={styles.cross}
      >
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
}
