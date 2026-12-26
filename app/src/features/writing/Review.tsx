// Review mistakes (docs/writing.md §4): what is in the list, and under Upcoming
// the rest of the level's schedule.

import { useRef } from "react";
import { useNavigate } from "react-router";
import {
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import { plural } from "../../lib/format";
import { byId } from "../../lib/levels";
import { daysUntil, status } from "../../lib/srs";
import { Button } from "../../ui/Button";
import { Disclosure } from "../../ui/Disclosure";
import { EmptyState } from "../../ui/EmptyState";
import { Loading } from "../../ui/Loading";
import { RatingPill } from "../../ui/RatingPill";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { StatusTag } from "../../ui/StatusTag";
import { useNow } from "../../ui/useNow";
import { WordRow } from "../../ui/WordRow";
import { cards } from "./cards";
import dock from "./dock.module.css";
import styles from "./review.module.css";
import {
  mistakes,
  pickSession,
  practiseAddress,
  SIZES,
  upcoming,
} from "./session";

function Rows({
  chars,
  items,
  now,
  onOpen,
}: {
  chars: readonly string[];
  items: readonly ReviewItem[];
  now: Date;
  onOpen: (char: string) => void;
}) {
  return (
    <ul className={styles.rows}>
      {chars.map((char) => {
        const card = cards.find((one) => one.char === char);
        const item = items.find((one) => one.itemKey === char);
        if (!card || !item) return null;
        const { lastRating, dueAt } = item;
        return (
          <li key={char}>
            <WordRow
              word={char}
              pinyin={card.pinyin}
              meanings={[card.meaning]}
              tags={
                lastRating ? (
                  <StatusTag status={status(item, now)} />
                ) : (
                  <span className={styles.note}>Saved from a test</span>
                )
              }
              trailing={
                lastRating &&
                dueAt && (
                  <RatingPill
                    rating={lastRating}
                    days={daysUntil(dueAt, now)}
                  />
                )
              }
              onOpen={() => {
                onOpen(char);
              }}
            />
          </li>
        );
      })}
    </ul>
  );
}

function Lists({ level }: { level: number }) {
  const items = useReviewItems("character");
  const navigate = useNavigate();
  const now = useNow(items);
  // Until the session shows, a second click must not open it again.
  const left = useRef(false);
  if (items === undefined) return <Loading />;
  const missed = mistakes(level, items, now);
  const later = upcoming(level, items, now);
  // As many as a session of quick handwriting at most.
  const early = later.slice(0, SIZES.at(-1));
  const practise = (chars: readonly string[]) => {
    if (left.current) return;
    left.current = true;
    void navigate(practiseAddress(chars));
  };
  const onChoose = () => {
    void navigate("/writing/choose");
  };
  const rows = (chars: readonly string[]) => (
    <Rows
      chars={chars}
      items={items}
      now={now}
      onOpen={(char) => {
        practise([char]);
      }}
    />
  );
  return (
    <>
      {missed.length === 0 ? (
        <EmptyState
          title="No mistakes to review"
          action={
            <>
              <Button
                onClick={() => {
                  practise(pickSession(level, SIZES[0], items, new Date()));
                }}
              >
                Practise {SIZES[0]} characters
              </Button>
              <Button variant="secondary" onClick={onChoose}>
                Choose characters
              </Button>
            </>
          }
        >
          Trace a character, then write it from memory. One you miss comes back
          here until you recall it cleanly.
        </EmptyState>
      ) : (
        <>
          <p className={styles.intro}>
            Characters rated Again or Hard return here until you recall them
            cleanly.
          </p>
          {rows(missed)}
        </>
      )}
      {later.length > 0 && (
        <Disclosure label="Upcoming" count={later.length}>
          {rows(later)}
          <Button
            variant="secondary"
            onClick={() => {
              practise(early);
            }}
          >
            Practise {early.length} early
          </Button>
        </Disclosure>
      )}
      {/* Last, so that it stays in view over both lists. */}
      {missed.length > 0 && (
        <div className={dock.dock}>
          <Button
            onClick={() => {
              practise(missed);
            }}
          >
            Practise {plural(missed.length, "mistake")}
          </Button>
        </div>
      )}
    </>
  );
}

export function Review() {
  const navigate = useNavigate();
  const level = useProfile()?.hskLevel;
  return (
    <SectionBackground section="writing">
      <ScreenHeader
        backLabel="Back to Writing"
        onBack={() => {
          void navigate("/writing");
        }}
        label={level ? `复习 · fùxí · ${byId(level).label}` : "复习 · fùxí"}
        title="Review mistakes"
      />
      {level ? <Lists level={level} /> : <Loading />}
    </SectionBackground>
  );
}
