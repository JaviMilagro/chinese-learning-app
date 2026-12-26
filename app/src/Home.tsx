// Home: the doors to the sections, the learner's profile button, and the
// changes the server refused.

import { useState } from "react";
import { useProfile } from "./data/functions";
import { Refused, SignOut } from "./features/account";
import styles from "./Home.module.css";
import { HomeTiles, type Built } from "./HomeTiles";
import { useScreenHeading } from "./ui/focus";
import { Sheet } from "./ui/Sheet";

// The sections that have their screens.
const BUILT: Built = { vocabulary: "/vocabulary", writing: "/writing" };

// The way to what Account will hold. Until it does, signing out is here.
function ProfileButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.profile}
        aria-label="Profile"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
        </svg>
      </button>
      {open && (
        <Sheet
          title="Profile"
          onClose={() => {
            setOpen(false);
          }}
        >
          <div className={styles.actions}>
            <SignOut />
          </div>
        </Sheet>
      )}
    </>
  );
}

export function Home() {
  const name = useProfile()?.name;
  const heading = useScreenHeading("Home");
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
        <ProfileButton />
      </header>
      <div className={styles.actions}>
        <Refused />
      </div>
      <HomeTiles built={BUILT} />
    </div>
  );
}
