import { byId } from "../lib/levels";
import { aboveLevelTone, toneVariables } from "../lib/theme";
import styles from "./Tag.module.css";

export function LevelBadge({
  level,
  above = false,
}: {
  level: number;
  // Above the learner's level, which is pointed out.
  above?: boolean;
}) {
  return (
    <span
      className={styles.level}
      style={above ? toneVariables(aboveLevelTone) : undefined}
    >
      {byId(level).label}
    </span>
  );
}
