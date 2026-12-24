// The first Home: the words of the current level, signing out, and the changes
// the server refused. The section tiles come with the sections, and Account
// takes signing out to the profile.

import { useEffect, useState } from "react";
import {
  countUnsent,
  dismissRefused,
  signOut,
  useRefused,
} from "./data/account";
import { useProfile } from "./data/functions";
import { wordsOfLevel, type Card } from "./lib/words";
import { Reload } from "./Reload";
import styles from "./Home.module.css";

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
  useEffect(() => {
    let current = true;
    wordsOfLevel(level).then(
      (cards) => {
        if (current) setWords([...cards].sort((a, b) => a.rank - b.rank));
      },
      () => {
        if (current) setWords("failed");
      },
    );
    return () => {
      current = false;
    };
  }, [level]);
  if (words === undefined) return <Loading />;
  if (words === "failed")
    return <Reload>The words could not be loaded.</Reload>;
  return (
    <>
      <h2>
        HSK {level} · {words.length} words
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

const CHANGES: Record<string, string> = {
  set_level: "Change of level",
  put_reviews: "Practice results",
  save_items: "Saved items",
};

function Refused() {
  const refused = useRefused();
  if (refused.length === 0) return null;
  return (
    <section aria-labelledby="refused">
      <h2 id="refused">Changes the server refused</h2>
      <ul>
        {refused.map(({ id, fn, reason }) => (
          <li key={id}>
            {CHANGES[fn] ?? fn}: {reason}{" "}
            <button
              type="button"
              onClick={() => {
                void dismissRefused(id);
              }}
            >
              Dismiss
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

// docs/contracts/app.md, Offline: signing out with unsent changes warns first.
function SignOut() {
  const [unsent, setUnsent] = useState(0);

  async function ask() {
    const count = await countUnsent();
    if (count === 0) await signOut();
    else setUnsent(count);
  }

  if (unsent === 0)
    return (
      <button
        type="button"
        onClick={() => {
          void ask();
        }}
      >
        Sign out
      </button>
    );
  return (
    <div role="alert">
      <p>
        {unsent === 1 ? "1 change has" : `${String(unsent)} changes have`} not
        been sent yet. Signing out deletes {unsent === 1 ? "it" : "them"}.
      </p>
      <button
        type="button"
        onClick={() => {
          void signOut();
        }}
      >
        Sign out and delete
      </button>
      <button
        type="button"
        onClick={() => {
          setUnsent(0);
        }}
      >
        Stay signed in
      </button>
    </div>
  );
}

export function Home() {
  const profile = useProfile();
  return (
    <div className={styles.screen}>
      <h1>Learn Chinese</h1>
      <SignOut />
      <Refused />
      {profile === undefined ? (
        <Loading />
      ) : (
        // The guard sends away anyone without a level.
        <Words key={profile?.hskLevel} level={profile?.hskLevel ?? 1} />
      )}
    </div>
  );
}
