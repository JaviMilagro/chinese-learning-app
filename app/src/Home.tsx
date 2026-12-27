// Home: the doors to the sections, the way to the profile, and the
// changes the server refused.

import { Link } from "react-router";
import { useProfile } from "./data/functions";
import { useKnownSections, useNoAnswer } from "./data/open";
import { Refused } from "./features/account";
import styles from "./Home.module.css";
import { HomeTiles, type Built } from "./HomeTiles";
import { useScreenHeading } from "./ui/focus";

// The sections that have their screens. Talk To Me also needs the server: it
// is closed where that has said it does not have it. With no answer from it,
// the screen of Talk To Me says what is missing.
const BUILT: Built = {
  vocabulary: "/vocabulary",
  writing: "/writing",
  listening: "/listening",
  testme: "/test",
};

function ProfileLink() {
  return (
    <Link to="/profile" className={styles.profile} aria-label="Profile">
      <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
      </svg>
    </Link>
  );
}

export function Home() {
  const name = useProfile()?.name;
  const heading = useScreenHeading("Home");
  const sections = useKnownSections();
  const noAnswer = useNoAnswer();
  const talk = noAnswer || (sections?.includes("talk") ?? true);
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.titles}>
          {/* There from the start: what is below does not move as it fills. */}
          <p className={styles.greeting}>
            {name && (
              <>
                <span>
                  <span lang="zh-CN">你好</span>，
                </span>
                <bdi className={styles.name}>{name}</bdi>
                {/* Read and copied, but not drawn between flex items. */}{" "}
                <span>
                  · <span lang="zh-Latn">nǐ hǎo</span>
                </span>
              </>
            )}
          </p>
          <h1 ref={heading} tabIndex={-1} className={styles.title}>
            Learn Chinese
          </h1>
        </div>
        <ProfileLink />
      </header>
      <div className={styles.actions}>
        <Refused />
      </div>
      <HomeTiles built={talk ? { ...BUILT, talk: "/talk" } : BUILT} />
    </div>
  );
}
