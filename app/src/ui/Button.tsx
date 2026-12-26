import type { ReactNode } from "react";
import styles from "./Button.module.css";

export function Button({
  variant = "primary",
  type = "button",
  disabled = false,
  onPress,
  onClick,
  children,
}: {
  // Beside the primary one, on white: "secondary" goes somewhere and takes the
  // section's colour, "neutral" says no or goes back. "tinted" is filled.
  variant?: "primary" | "secondary" | "neutral" | "tinted" | "ghost" | "danger";
  type?: "button" | "submit";
  disabled?: boolean;
  // A pointer, Enter or Space went down on it.
  onPress?: () => void;
  // Given how many clicks in a row this is.
  onClick?: (clicks: number) => void;
  children: ReactNode;
}) {
  return (
    <button
      // eslint-disable-next-line react/button-has-type -- the type is one of two literals
      type={type}
      className={`${String(styles.button)} ${String(styles[variant])}`}
      disabled={disabled}
      onPointerDown={onPress}
      onKeyDown={(event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        // A held key is one press.
        if (event.repeat) event.preventDefault();
        else onPress?.();
      }}
      onClick={(event) => {
        onClick?.(event.detail);
      }}
    >
      {children}
    </button>
  );
}
