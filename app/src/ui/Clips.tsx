// A clip at its own speed and slowly, side by side.

import { AudioButton } from "./AudioButton";
import styles from "./Clips.module.css";

export function Clips({
  src,
  label,
  compact = false,
}: {
  src: string;
  // What is heard, such as "学 xué".
  label: string;
  // The slow button says only its speed.
  compact?: boolean;
}) {
  return (
    <div className={styles.clips}>
      <AudioButton src={src} label={label} />
      <AudioButton src={src} label={label} slow compact={compact} />
    </div>
  );
}
