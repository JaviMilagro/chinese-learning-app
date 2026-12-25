// Home: the doors to the sections, the learner's profile button, and the
// changes the server refused. The words of the current level stay underneath
// until Vocabulary's Browse shows them.

import { useEffect, useState } from "react";
import { useProfile } from "./data/functions";
import { Refused, SignOut } from "./features/account";
import styles from "./Home.module.css";
import { HomeTiles, type Built } from "./HomeTiles";
import { byId } from "./lib/levels";
import { wordsOfLevel, type Card } from "./lib/words";
import { useScreenHeading } from "./ui/focus";
import { Loading } from "./ui/Loading";
import { Reload, useStale } from "./ui/Reload";
import { Sheet } from "./ui/Sheet";

function Words({ level }: { level: number }) {
  const [words, setWords] = useState<readonly Card[] | "failed">();
  // The app already asks for a reload when a part of it is gone: once is enough.
  const stale = useStale();
  useEffect(() => {
    wordsOfLevel(level).then(
      (cards) => {
        setWords([...cards].sort((a, b) => a.rank - b.rank));
      },
      () => {
        setWords("failed");
      },
    );
  }, [level]);
  if (words === undefined) return <Loading />;
  if (words === "failed")
    return stale ? null : <Reload>The words could not be loaded.</Reload>;
  return (
    <>
      <h2 id="words">
        {byId(level).label} · {words.length} words
      </h2>
      <ul aria-labelledby="words">
        {words.map((word) => (
          <li key={word.id}>
            <span lang="zh-CN">{word.word}</span> {word.pinyin} ·{" "}
            {word.meanings.join("; ")}
          </li>
        ))}
      </ul>
    </>
  );
}

// No section has its screen yet.
const BUILT: Built = {};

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
  const profile = useProfile();
  const level = profile?.hskLevel;
  const heading = useScreenHeading("Home");
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div>
          {profile?.name && (
            <span className={styles.greeting}>
              <span lang="zh-CN">你好</span>，{profile.name} ·{" "}
              <span lang="zh-Latn">nǐ hǎo</span>
            </span>
          )}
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
      {/* The guard sends away anyone without a level. */}
      {level ? <Words key={level} level={level} /> : <Loading />}
    </div>
  );
}
