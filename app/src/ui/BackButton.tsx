import styles from "./Header.module.css";

export function BackButton({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={styles.back}
      aria-label={label}
      onClick={onClick}
    >
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
        <path d="M15 5l-7 7 7 7" />
      </svg>
    </button>
  );
}
