import { useRef, useState } from "react";
import styles from "./SearchField.module.css";

export function SearchField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  // The text while an input method is composing it. Half a word is shown but
  // not searched.
  const [composed, setComposed] = useState<string>();
  return (
    <div className={styles.field}>
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24">
        <circle cx="11" cy="11" r="7" />
        <path d="M20 20l-4-4" />
      </svg>
      <input
        ref={input}
        type="search"
        className={styles.input}
        aria-label={label}
        placeholder={placeholder}
        value={composed ?? value}
        onChange={(event) => {
          if (composed === undefined) onChange(event.target.value);
          else setComposed(event.target.value);
        }}
        onCompositionStart={() => {
          setComposed(value);
        }}
        onCompositionEnd={(event) => {
          setComposed(undefined);
          onChange(event.currentTarget.value);
        }}
      />
      {value && (
        <button
          type="button"
          className={styles.clear}
          aria-label="Clear search"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
        >
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </div>
  );
}
