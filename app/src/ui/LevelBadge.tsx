import { byId } from "../lib/levels";
import styles from "./Tag.module.css";

export function LevelBadge({ level }: { level: number }) {
  return <span className={styles.level}>{byId(level).label}</span>;
}
