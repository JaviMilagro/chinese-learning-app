import type { ReactNode } from "react";
import { useScreenHeading } from "./focus";
import styles from "./Header.module.css";
import { HeaderRow, type HeaderProps } from "./HeaderRow";

export function ScreenHeader({
  label,
  title,
  documentTitle = title,
  labelLang = "zh-CN",
  ...row
}: HeaderProps & {
  // Above the title: the section's name in Chinese with its pinyin, or another
  // line with its language named.
  label?: ReactNode;
  labelLang?: string;
  title: string;
  // The page's name, where the title alone would not say which page it is.
  documentTitle?: string;
}) {
  // docs/contracts/app.md, Screens: the page is named and the heading focused.
  const heading = useScreenHeading(documentTitle);
  return (
    <HeaderRow {...row}>
      {label && (
        <span lang={labelLang} className={styles.label}>
          {label}
        </span>
      )}
      <h1 ref={heading} tabIndex={-1} className={styles.title}>
        {title}
      </h1>
    </HeaderRow>
  );
}
