// Before a mock (docs/test-me.md §6, §10): its rules, and the start, which
// waits until every recording and picture of the paper is on the device.

import { useEffect, useState } from "react";
import { byId } from "../../lib/levels";
import { downloadMedia, MediaError } from "../../lib/media";
import { Button } from "../../ui/Button";
import { ScreenHeader } from "../../ui/ScreenHeader";
import styles from "./mock.module.css";
import { mediaOf, type Paper } from "./paper";

const NAMES = { reading: "Reading", writing: "Writing" };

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

// What the learner is told before they sit this paper.
function rules(paper: Paper): [string, string][] {
  const { level, items } = paper.form;
  const { listenPlays, pinyin } = byId(level).exam;
  const later = paper.sections.map((one) => NAMES[one.id]).join(" and ");
  const timed = paper.sections
    .map((one) => `${NAMES[one.id]} ${String(one.minutes)} min`)
    .join(", ");
  const shown = {
    all: "Pinyin is shown above printed Chinese.",
    gap_only: "Pinyin is shown only over a gap.",
    none: "No pinyin is shown.",
  };
  const listening = items.filter((one) => one.section === "listening").length;
  return [
    [
      "The recordings play by themselves",
      `${String(listening)} questions, each played ${
        listenPlays === 1 ? "once" : `${String(listenPlays)} times`
      }. No pause, no replay, no going back.`,
    ],
    [
      `${later}: any order`,
      `Move freely in a section until its time is up: ${timed}. Then it is handed in.`,
    ],
    ...(paper.transferMin > 0
      ? ([
          [
            "A pause after Listening",
            `${String(paper.transferMin)} min to copy your answers. You may skip it.`,
          ],
        ] as [string, string][])
      : []),
    ["Chinese only", `${shown[pinyin]} English comes with the result.`],
  ];
}

export function Intro({
  paper,
  onBegin,
  onBack,
}: {
  paper: Paper;
  onBegin: () => void;
  onBack: () => void;
}) {
  const [download, again] = useDownload(paper);
  const { level, length, items } = paper.form;
  const ready = download.at === "ready" || download.at === "cannot-keep";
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
        <h2 className={styles.number}>{items.length} questions</h2>
        <ul className={styles.rules}>
          {rules(paper).map(([title, text]) => (
            <li key={title}>
              <strong>{title}</strong>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      </section>
      <p role="status" className={styles.status}>
        {download.at === "fetching" &&
          (download.total > 0
            ? `Downloading the mock: ${String(download.done)} of ${String(download.total)}`
            : "Downloading the mock…")}
        {download.at === "ready" && "Turn your sound on."}
        {download.at === "cannot-keep" &&
          "This device cannot keep the recordings. Stay connected while you sit the mock."}
        {download.at === "not-fetched" &&
          "The mock could not be downloaded. Check your connection."}
      </p>
      {download.at === "not-fetched" ? (
        <Button onClick={again}>Try again</Button>
      ) : (
        <Button
          unavailable={!ready}
          onClick={(clicks) => {
            // Not the second tap of what led here.
            if (ready && clicks < 2) onBegin();
          }}
        >
          Begin Listening
        </Button>
      )}
    </>
  );
}
