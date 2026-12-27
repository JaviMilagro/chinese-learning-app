// The level, the last mock, the way to another one and to the next level
// (docs/account.md §3.4, §4 and §8). Without a paper of its level there is no
// mock button, and no "not taken" line. How the next level opens stays under the
// breakdown: it is the rule.

import { useCallback } from "react";
import {
  useLatestResult,
  useReviewItems,
  useWaitingMock,
  type Profile,
} from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { count, lockHint, passKept } from "../../lib/format";
import { byId } from "../../lib/levels";
import { hasMock } from "../../lib/mocks";
import { progress } from "../../lib/progress";
import { wordsOfLevel } from "../../lib/words";
import { Disclosure } from "../../ui/Disclosure";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { LastMock, SectionScores } from "./LastMock";
import { nextToStudy } from "./nextLevel";
import styles from "./profile.module.css";
import { TakeMock } from "./TakeMock";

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
  const mockLevel = Math.min(highest, CONTENT_MAX_LEVEL);
  const next = nextToStudy(highest);
  const last = useLatestResult("mock");
  const waiting = useWaitingMock();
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
      <LastMock level={mockLevel} last={last} waiting={waiting} />
      {hasMock(mockLevel) && <TakeMock level={mockLevel} current={level.id} />}
      <Disclosure label="View breakdown">
        {!waiting && last && <SectionScores result={last} />}
        <WordsStarted level={level.id} />
        {next && (
          <p className={styles.next}>
            <strong>
              Next level: {next.label} ({count(next.cumulativeWords)} words)
            </strong>
            {/* A pass of the last level with lessons is kept. */}
            {highest > CONTENT_MAX_LEVEL
              ? passKept(next.label)
              : lockHint(next.id, highest)}
          </p>
        )}
      </Disclosure>
    </section>
  );
}
