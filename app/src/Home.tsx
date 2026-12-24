// The first Home: the words of the current level, signing out, and the changes
// the server refused. The section tiles come with the sections, and Account
// takes signing out to the profile.

import { useEffect, useState } from "react";
import { useProfile } from "./data/functions";
import { Refused, SignOut } from "./features/account";
import { byId } from "./lib/levels";
import { wordsOfLevel, type Card } from "./lib/words";
import { useScreenHeading } from "./ui/focus";
import { Reload, useStale } from "./ui/Reload";
import styles from "./ui/screen.module.css";

// A request that hangs never ends, so a long wait offers a way out.
export const SLOW_MS = 10_000;

function Loading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => {
      setSlow(true);
    }, SLOW_MS);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  return slow ? (
    <Reload>This is taking a long time.</Reload>
  ) : (
    <p role="status">Loading…</p>
  );
}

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
      <h2>
        {byId(level).label} · {words.length} words
      </h2>
      <ul>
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

export function Home() {
  const level = useProfile()?.hskLevel;
  const heading = useScreenHeading("Home");
  return (
    <div className={styles.screen}>
      <h1 ref={heading} tabIndex={-1}>
        Learn Chinese
      </h1>
      <SignOut />
      <Refused />
      {/* The guard sends away anyone without a level. */}
      {level ? <Words key={level} level={level} /> : <Loading />}
    </div>
  );
}
