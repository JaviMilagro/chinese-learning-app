import type { ReactNode, Ref } from "react";
import styles from "./Button.module.css";

export function Button({
  variant = "primary",
  type = "button",
  disabled = false,
  unavailable = false,
  ref,
  describedBy,
  expanded,
  controls,
  onPress,
  onClick,
  children,
}: {
  // "primary": the one thing the screen is for. "secondary": another way on,
  // such as "Review due words". "neutral": says no or goes back, such as
  // "Already know" or "Cancel". "tinted": does it again or shows more of the
  // same, such as "Play again". "ghost": a quiet link, on white or the light end
  // of a gradient. "danger": removes something for good, or signs out
  // leaving unsent changes behind.
  variant?: "primary" | "secondary" | "neutral" | "tinted" | "ghost" | "danger";
  type?: "button" | "submit";
  disabled?: boolean;
  // Looks disabled and says so, but takes the press, to say why nothing
  // happens.
  unavailable?: boolean;
  ref?: Ref<HTMLButtonElement>;
  // The id of a line that says more about the press.
  describedBy?: string | undefined;
  // For a button that shows and hides a panel: whether it shows, and its id.
  expanded?: boolean;
  controls?: string | undefined;
  // A pointer, Enter or Space went down on it.
  onPress?: () => void;
  // Given how many clicks in a row this is.
  onClick?: (clicks: number) => void;
  children: ReactNode;
}) {
  return (
    <button
      ref={ref}
      aria-describedby={describedBy}
      aria-expanded={expanded}
      aria-controls={controls}
      // eslint-disable-next-line react/button-has-type -- the type is one of two literals
      type={type}
      className={`${String(styles.button)} ${String(styles[variant])}`}
      disabled={disabled}
      aria-disabled={unavailable || undefined}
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
