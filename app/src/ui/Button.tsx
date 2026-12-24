import type { ReactNode } from "react";
import styles from "./Button.module.css";

export function Button({
  variant = "primary",
  type = "button",
  disabled = false,
  onClick,
  children,
}: {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      // eslint-disable-next-line react/button-has-type -- the type is one of two literals
      type={type}
      className={`${String(styles.button)} ${String(styles[variant])}`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}
