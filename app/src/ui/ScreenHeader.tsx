import styles from "./Header.module.css";
import { HeaderRow, type HeaderProps } from "./HeaderRow";

export function ScreenHeader({
  label,
  title,
  ...row
}: HeaderProps & {
  // The section's name in Chinese with its pinyin, above the title.
  label?: string;
  title: string;
}) {
  return (
    <HeaderRow {...row}>
      {label && (
        <span lang="zh-CN" className={styles.label}>
          {label}
        </span>
      )}
      <h1 className={styles.title}>{title}</h1>
    </HeaderRow>
  );
}
