// Before a mock (docs/test-me.md §6, §10): its rules, and the start, which
// waits until every recording and picture of the paper is on the device.

import { useEffect, useState } from "react";
import { byId } from "../../lib/levels";
import { downloadMedia, MediaError } from "../../lib/media";
import { Button } from "../../ui/Button";
import { Chips } from "../../ui/Chips";
import { ScreenHeader } from "../../ui/ScreenHeader";
import styles from "./mock.module.css";
import { mediaOf, type Paper, SECTION_NAMES } from "./paper";
import type { Session } from "./session";

// Each recording of a mock is played this often (data/content/exam-formats.json).
const TIMES = ["", "once", "twice"];

type Download =
  | { at: "fetching"; done: number; total: number }
  // "cannot-keep": this page stores nothing, so the sitting needs a connection.
  | { at: "ready" | MediaError["reason"] };

function useDownload(paper: Paper) {
  const [state, setState] = useState<Download>({
    at: "fetching",
    done: 0,
    total: 0,
  });
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let left = false;
    const say = (next: Download) => {
      if (!left) setState(next);
    };
    say({ at: "fetching", done: 0, total: 0 });
    downloadMedia(mediaOf(paper.form), (done, total) => {
      say({ at: "fetching", done, total });
    }).then(
      () => {
        say({ at: "ready" });
      },
      (error: unknown) => {
        say({
          at: error instanceof MediaError ? error.reason : "not-fetched",
        });
      },
    );
    return () => {
      left = true;
    };
  }, [paper, tries]);
  return [
    state,
    () => {
      setTries((n) => n + 1);
    },
  ] as const;
}

// The exam in its own order, a row for each thing that happens.
function outline(paper: Paper, delivery: Session["delivery"]) {
  const { level, length, items } = paper.form;
  const { exam } = byId(level);
  const timed = (length === "full" ? exam.sections : exam.miniSections) ?? [];
  const listening = timed.find((one) => one.id === "L")?.minutes ?? 0;
  // On a computer there are no answers to copy.
  const pause = delivery === "paper" ? paper.transferMin : 0;
  const total = paper.sections.reduce(
    (sum, one) => sum + one.minutes,
    listening + pause,
  );
  const [first, ...rest] = paper.sections.map(
    (one) => `${SECTION_NAMES[one.id]}, ${String(one.minutes)} min`,
  );
  const rows = [
    `Listening, about ${String(listening)} min: ${String(paper.steps.length)} questions. Each recording plays ${TIMES[exam.listenPlays] ?? ""}, by itself. No going back.`,
    ...(pause > 0 ? [`Pause, ${String(pause)} min: you may skip it.`] : []),
    ...(first ? [`${first}: any order, until the time is up.`] : []),
    ...rest.map((one) => `${one}: the same.`),
    {
      all: "Pinyin is shown over Chinese.",
      gap_only: "Pinyin is shown only over a gap.",
      none: "No pinyin.",
    }[exam.pinyin],
  ];
  return {
    head: `${String(items.length)} questions, about ${String(total)} min`,
    rows,
  };
}

export function Intro({
  paper,
  onBegin,
  onBack,
}: {
  paper: Paper;
  onBegin: (delivery: Session["delivery"]) => void;
  onBack: () => void;
}) {
  const [download, again] = useDownload(paper);
  const { level, length } = paper.form;
  const [delivery, setDelivery] = useState<Session["delivery"]>("paper");
  const { head, rows } = outline(paper, delivery);
  const written = paper.form.items.some(
    (item) => item.type === "write_char_pinyin",
  );
  // What is read out: the start and the end of the download, not its count.
  const said = {
    fetching: "Downloading the mock…",
    ready: "Ready. Turn your sound on.",
    "cannot-keep":
      "The recordings are not saved on this device yet. Stay connected while you sit the mock. Turn your sound on.",
    "not-fetched":
      "The mock could not be downloaded. Try again, or come back later.",
  }[download.at];
  const begin = (clicks: number) => {
    // Not the second tap of what led here.
    if (clicks < 2) onBegin(delivery);
  };
  return (
    <>
      <ScreenHeader
        backLabel="Back to Test Me"
        onBack={onBack}
        label={byId(level).label}
        labelLang="en"
        title={length === "full" ? "Full mock" : "Mini mock"}
      />
      <section className={styles.card}>
        <h2 className={styles.number}>{head}</h2>
        <ul className={styles.rules}>
          {rows.map((row) => (
            <li key={row}>{row}</li>
          ))}
        </ul>
      </section>
      {/* Only where it changes something. */}
      {(written || paper.transferMin > 0) && (
        <>
          <Chips
            label="How you sit it"
            options={[
              ["paper", "Paper"],
              ["computer", "Computer"],
            ]}
            value={delivery}
            onPick={(value) => {
              setDelivery(value === "computer" ? "computer" : "paper");
            }}
          />
          {written && (
            <p className={styles.status}>
              {delivery === "paper"
                ? "Characters are drawn by hand."
                : "Characters are typed by their pinyin."}
            </p>
          )}
        </>
      )}
      <p role="status" className={styles.status}>
        {said}
      </p>
      {download.at === "fetching" && download.total > 0 && (
        <p className={styles.status}>
          {download.done} of {download.total}
        </p>
      )}
      {download.at === "fetching" || download.at === "ready" ? (
        <Button
          unavailable={download.at !== "ready"}
          onClick={(clicks) => {
            if (download.at === "ready") begin(clicks);
          }}
        >
          Begin Listening
        </Button>
      ) : (
        <Button onClick={again}>Try again</Button>
      )}
      {download.at === "cannot-keep" && (
        <Button variant="neutral" onClick={begin}>
          Begin without saving
        </Button>
      )}
    </>
  );
}
