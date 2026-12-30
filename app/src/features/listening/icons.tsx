import type { ReactNode } from "react";
import { Replay as RoundAgain } from "../../ui/Replay";
import styles from "./icons.module.css";

const Icon = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    className={className ?? styles.line}
  >
    {children}
  </svg>
);

export const Play = () => (
  <Icon className={styles.solid}>
    <path d="M8 5.5v13l11-6.5-11-6.5z" />
  </Icon>
);

export const Check = () => (
  <Icon>
    <path d="M5 13l4 4L19 7" />
  </Icon>
);

export const Missed = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8v5m0 3.5v.1" />
  </Icon>
);

export const Replay = () => <RoundAgain className={styles.line} />;

export const Headphones = () => (
  <Icon>
    <path d="M4 14v-2a8 8 0 0 1 16 0v2" />
    <rect x="3" y="14" width="4.5" height="6.5" rx="1.6" />
    <rect x="16.5" y="14" width="4.5" height="6.5" rx="1.6" />
  </Icon>
);
