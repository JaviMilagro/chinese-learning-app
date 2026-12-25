import { useScreenHeading } from "./focus";
import styles from "./Header.module.css";
import { HeaderRow, type HeaderProps } from "./HeaderRow";

export function ScreenHeader({
  label,
  title,
  documentTitle = title,
  ...row
}: HeaderProps & {
  // The section's name in Chinese with its pinyin, above the title.
  label?: string;
  title: string;
  // The page's name, where the title alone would not say which page it is.
  documentTitle?: string;
}) {
  // docs/contracts/app.md, Screens: the page is named and the heading focused.
  const heading = useScreenHeading(documentTitle);
  return (
    <HeaderRow {...row}>
      {label && (
        <span lang="zh-CN" className={styles.label}>
          {label}
        </span>
      )}
      <h1 ref={heading} tabIndex={-1} className={styles.title}>
        {title}
      </h1>
    </HeaderRow>
  );
}
