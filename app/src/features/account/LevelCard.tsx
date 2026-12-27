// The level, the mock and the way to the next level (docs/account.md §3.4, §4
// and §8). No mock can be taken yet, so no score is shown. Without a paper of
// its level the card has no mock line, bar or pass mark. How the next level
// opens stays under the breakdown: it is the rule.

import { useCallback } from "react";
import { useReviewItems, type Profile } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { count, lockHint, passRule } from "../../lib/format";
import { byId, find } from "../../lib/levels";
import { hasMock } from "../../lib/mocks";
import { progress } from "../../lib/progress";
import { wordsOfLevel } from "../../lib/words";
import { Disclosure } from "../../ui/Disclosure";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import styles from "./profile.module.css";

// The same count as Vocabulary's bar, over the words up to the level.
function WordsStarted({ level }: { level: number }) {
  const items = useReviewItems("word");
  const cards = useLoaded(
    useCallback(
      () =>
        Promise.all(
          Array.from({ length: level }, (_, i) => wordsOfLevel(i + 1)),
        ).then((lists) => lists.flat()),
      [level],
    ),
  );
  return (
    <div className={styles.line}>
      <span className={styles.muted}>Vocabulary started</span>
      <WhenRead value={cards} failure="The words could not be loaded.">
        {(read) => {
          if (!items) return <span>…</span>;
          const { total, mastered, learning } = progress(read, items);
          return (
            <strong>
              {count(mastered + learning)} / {count(total)}
            </strong>
          );
        }}
      </WhenRead>
    </div>
  );
}

export function LevelCard({ learner }: { learner: Profile }) {
  // Set since onboarding, which the guard asks for.
  const level = byId(learner.hskLevel ?? 1);
  const highest = learner.highestUnlockedLevel ?? level.id;
  // There is no mock of a level that has no content.
  const mock = byId(Math.min(highest, CONTENT_MAX_LEVEL));
  const next = find(highest + 1);
  const { passRatio } = mock.exam;
  return (
    <section className={styles.level} aria-label="Current level">
      <div>
        <h2 className={styles.eyebrow}>CURRENT LEVEL</h2>
        <p className={styles.levelName}>
          {level.label}{" "}
          <span className={styles.muted}>
            {count(level.cumulativeWords)} words
          </span>
        </p>
      </div>
      {hasMock(mock.id) && (
        <div className={styles.mock}>
          <p>No {mock.label} mock taken yet</p>
          {passRatio !== null && (
            <span aria-hidden="true" className={styles.bar}>
              <span style={{ left: `${String(passRatio * 100)}%` }} />
            </span>
          )}
          <p className={styles.muted}>{passRule(mock.exam).short}</p>
        </div>
      )}
      <Disclosure label="View breakdown">
        <WordsStarted level={level.id} />
        {next && (
          <p className={styles.next}>
            <strong>
              Next level: {next.label} ({count(next.cumulativeWords)} words)
            </strong>
            {lockHint(next.id, highest)}
          </p>
        )}
      </Disclosure>
    </section>
  );
}
