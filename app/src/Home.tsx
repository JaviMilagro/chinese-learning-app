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

type Loaded = readonly Card[] | "failed";

// The words of the level, by rank: undefined while they are on their way.
function useWords(level: number | null | undefined): Loaded | undefined {
  const [loaded, setLoaded] = useState<{ level: number; words: Loaded }>();
  useEffect(() => {
    if (!level) return;
    wordsOfLevel(level).then(
      (cards) => {
        const words = [...cards].sort((a, b) => a.rank - b.rank);
        setLoaded({ level, words });
      },
      () => {
        setLoaded({ level, words: "failed" });
      },
    );
  }, [level]);
  // Those of the level before are not shown under this one's name.
  return loaded && loaded.level === level ? loaded.words : undefined;
}

function Words({ level, words }: { level: number; words: readonly Card[] }) {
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
  const words = useWords(level);
  // The app already asks for a reload when a part of it is gone: once is enough.
  const stale = useStale();
  const heading = useScreenHeading("Home");
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.titles}>
          {profile?.name && (
            <p className={styles.greeting}>
              <span lang="zh-CN">你好</span>，
              <bdi className={styles.name}>{profile.name}</bdi> ·{" "}
              <span lang="zh-Latn">nǐ hǎo</span>
            </p>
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
      {/* What is being waited for is said above the tiles, on the first screen.
          The guard sends away anyone without a level. */}
      {words === undefined && <Loading />}
      {words === "failed" && !stale && (
        <Reload>The words could not be loaded.</Reload>
      )}
      <HomeTiles built={BUILT} />
      {level && Array.isArray(words) && <Words level={level} words={words} />}
    </div>
  );
}
