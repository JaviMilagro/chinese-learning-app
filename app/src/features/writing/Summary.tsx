// The end of a session (docs/writing.md §4): every character rated since it
// started, with what Trace and Recall counted where this page saw it.

import { useState } from "react";
import { useNavigate } from "react-router";
import { byId } from "../../lib/levels";
import { capitalize, plural } from "../../lib/format";
import { formatDays, isMistake, type Rating } from "../../lib/srs";
import { Button } from "../../ui/Button";
import { Disclosure } from "../../ui/Disclosure";
import { useScreenHeading } from "../../ui/focus";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { RatingPill } from "../../ui/RatingPill";
import { SegmentedTabs } from "../../ui/SegmentedTabs";
import { needsHelp, type Recalled, type Traced } from "./attempt";
import { cards } from "./cards";
import styles from "./practise.module.css";
import { practiseAddress } from "./session";

export interface Seen {
  // Null when Trace was skipped.
  trace: Traced | null;
  recall: Recalled;
}

const isTricky = ({ rating }: Rated) => isMistake(rating);

function compact({ trace, recall }: Seen) {
  const traced = !trace
    ? "skipped"
    : trace.hinted.length
      ? plural(trace.hinted.length, "auto-hint")
      : trace.animatedAfterStart
        ? "stroke order peek"
        : plural(trace.mistakes, "mistake");
  const recalled = recall.gaveUp
    ? "revealed"
    : recall.mistakes
      ? plural(recall.mistakes, "mistake")
      : "perfect";
  return `Trace: ${traced} · Recall: ${recalled}`;
}

// The two lines of an opened row.
function Phases({ trace, recall }: Seen) {
  const traced = !trace
    ? "skipped"
    : `${plural(trace.mistakes, "mistake")} · ${
        trace.animatedAfterStart
          ? "stroke order peek"
          : plural(trace.hinted.length, "auto-hint")
      }`;
  const recalled = recall.gaveUp
    ? "Tapped “I don’t remember”"
    : `${plural(recall.mistakes, "mistake")} · ${recall.mistakes ? "completed" : "from memory"}`;
  return (
    <dl className={styles.phases}>
      <dt>Trace</dt>
      <dd>{traced}</dd>
      <dt>Recall</dt>
      <dd>{recalled}</dd>
    </dl>
  );
}

function note({ trace, recall }: Seen, rating: Rating, days: number) {
  const due = formatDays(days);
  const mistakes = plural(recall.mistakes, "recall mistake");
  const helped = trace !== null && needsHelp(trace);
  if (rating === "easy")
    return `Easy — ${trace ? "clean trace and " : ""}perfect recall · returns ${due}`;
  if (rating === "good")
    return `Good — ${helped ? "clean recall, Trace needed help" : mistakes} · returns ${due}`;
  if (rating === "hard")
    return `Hard — ${mistakes}${helped ? " with Trace help" : ""}, added to Review mistakes`;
  return `Again — ${recall.gaveUp ? "answer revealed" : mistakes}, returns ${due} in Review mistakes`;
}

export interface Rated {
  char: string;
  rating: Rating;
  days: number;
  // Undefined for one written before a reload.
  seen?: Seen | undefined;
}

function Row({ char, rating, days, seen }: Rated) {
  const card = cards.find((one) => one.char === char);
  const head = (
    <span className={styles.row}>
      <span className={styles.char} lang="zh-CN">
        {char}
      </span>
      <span className={styles.words}>
        {card?.pinyin} · {card?.meaning}
        {seen && <span className={styles.compact}>{compact(seen)}</span>}
      </span>
      <RatingPill rating={rating} days={days} />
    </span>
  );
  // Before a reload, only the rating and the date are known.
  if (!seen) return <div className={styles.plain}>{head}</div>;
  return (
    <Disclosure label={head}>
      <Phases {...seen} />
      <p>{note(seen, rating, days)}</p>
    </Disclosure>
  );
}

export function Summary({
  level,
  rated,
}: {
  level: number;
  rated: readonly Rated[];
}) {
  const heading = useScreenHeading("Session complete");
  const navigate = useNavigate();
  const [tab, setTab] = useState<"all" | "tricky">("all");
  const tricky = rated.filter(isTricky);
  const records = rated.flatMap(({ seen }) => seen ?? []);
  // Counts that would leave some characters out are not shown.
  const complete = records.length === rated.length;
  const stats: [string, string][] = [["Tricky", String(tricky.length)]];
  if (complete) {
    const clean = records.filter(
      ({ recall }) => !recall.gaveUp && !recall.mistakes,
    );
    const hints = records.reduce(
      (sum, { trace }) =>
        sum +
        (trace ? trace.hinted.length + Number(trace.animatedAfterStart) : 0),
      0,
    );
    stats.unshift([
      "Clean recall",
      `${String(clean.length)} / ${String(rated.length)}`,
    ]);
    stats.push(["Trace hints", String(hints)]);
  }
  const shown = tab === "all" ? rated : tricky;
  const list = shown.length ? (
    <ul className={styles.rows}>
      {shown.map((one) => (
        <li key={one.char}>
          <Row {...one} />
        </li>
      ))}
    </ul>
  ) : (
    <p className={styles.none}>No tricky characters this time.</p>
  );
  const back = () => {
    void navigate("/writing", { replace: true });
  };
  const characters = plural(rated.length, "handwriting character");
  return (
    <>
      <ProgressHeader
        backLabel="Back to Writing"
        onBack={back}
        label="SESSION COMPLETE"
        current={rated.length}
        total={rated.length}
      />
      <div className={styles.about}>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          Nice work!
        </h1>
        <p>
          {capitalize(characters)} · {byId(level).label}
        </p>
        <dl className={styles.stats}>
          {stats.map(([name, value]) => (
            <div key={name}>
              <dt>{name}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </div>
      {rated.length > 5 ? (
        <SegmentedTabs
          label="Characters shown"
          value={tab}
          onChange={setTab}
          tabs={[
            { id: "all", label: "All characters", count: rated.length },
            { id: "tricky", label: "Tricky", count: tricky.length },
          ]}
        >
          {list}
        </SegmentedTabs>
      ) : (
        list
      )}
      {tricky.length > 0 && (
        <Button
          onClick={(clicks) => {
            if (clicks < 2)
              void navigate(practiseAddress(tricky.map(({ char }) => char)), {
                replace: true,
              });
          }}
        >
          Practise {plural(tricky.length, "tricky character")}
        </Button>
      )}
      <Button variant="neutral" onClick={back}>
        Back to Writing
      </Button>
    </>
  );
}
