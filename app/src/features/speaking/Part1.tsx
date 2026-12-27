// Part 1 of HSK Speaking, listen and repeat (docs/test-me-speaking.md §3.1):
// each sentence is heard once, with no text, and said again within 10 seconds.

import { useContext, useEffect, useState } from "react";
import type { SpeakingSet } from "../../lib/content-types";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/focus";
import { useExamPlayback } from "../../ui/useExamPlayback";
import { SpeakingCard } from "./SpeakingCard";
import styles from "./speaking.module.css";
import { HeldContext } from "./steps";
import { once } from "./Trouble";
import { useAnswers, type Answer } from "./useAnswers";
import { useRecording, type Send } from "./useRecording";

export const REPEAT_SECONDS = 10;
// Orange, then red (docs/test-me-speaking.md §1).
const WARNINGS = [5, 3];

// The id and the recording of a sentence: its text is never shown.
export type RepeatItem = Pick<SpeakingSet["repeat"][number], "id"> & {
  audio: string;
};

// Why the sentence was not heard to its end.
const STOPPED = {
  left: "You left while the sentence was playing.",
  cut: "The sentence was cut off.",
  failed: "The sentence could not be played.",
};

export function Part1({
  level,
  items,
  send,
  onDone,
  onBack,
}: {
  level: number;
  items: readonly RepeatItem[];
  send: Send;
  // The answers given, one for each sentence that was not skipped.
  onDone: (answers: Answer[], capped?: boolean) => void;
  onBack: () => void;
}) {
  const [stopped, setStopped] = useState<keyof typeof STOPPED | null>(null);
  const recording = useRecording({ seconds: REPEAT_SECONDS, send });
  const { state, prepare, record, release, reset } = recording;
  const answered = useAnswers(items, reset, onDone);
  const playback = useExamPlayback({ clip: answered.item.audio, plays: 1 });

  const heard = playback.phase === "done";
  const playing = playback.phase === "playing";
  const interrupted = playback.phase === "interrupted";

  // A sentence that ended behind a question waits for a tap.
  const held = useContext(HeldContext);
  const [waited, setWaited] = useState(false);
  const unbegun = state.phase === "idle" || state.phase === "ready";
  if (held && heard && unbegun && !waited) setWaited(true);

  // The sentence has ended: the answer begins.
  useEffect(() => {
    if (heard && state.phase === "ready" && !held && !waited) record();
  }, [heard, state.phase, held, waited, record]);

  // A sentence not heard whole, or one during which the microphone was lost,
  // is heard again from its start.
  const spoilt = state.phase === "trouble" && playing;
  // Why is read as it happens: a listener of our own would be taken off by the
  // render the player's brings, before it was called.
  if (interrupted && !stopped)
    setStopped(
      document.visibilityState === "hidden"
        ? "left"
        : playback.heard
          ? "cut"
          : "failed",
    );
  const failed = playback.phase === "failed" || stopped === "failed";
  const restart = playback.reset;
  useEffect(() => {
    if (interrupted || spoilt) restart();
  }, [interrupted, spoilt, restart]);

  // No sentence is coming: the microphone is let go.
  useEffect(() => {
    if (failed || stopped) release();
  }, [failed, stopped, release, state.phase]);

  // Also the way to record again: a sentence already heard is not played.
  const play = () => {
    setStopped(null);
    setWaited(false);
    void prepare().then((open) => {
      if (open) playback.start();
    });
  };

  // The sentence still has to be heard.
  const waiting =
    (state.phase === "idle" || state.phase === "ready") && !playing;
  const why = failed ? "failed" : stopped;

  return (
    <SpeakingCard
      level={level}
      part={1}
      noun="sentence"
      index={answered.index}
      count={answered.count}
      recording={recording}
      warnings={WARNINGS}
      listening={playing}
      retry={{ label: heard ? "Record again" : "Try again", act: play }}
      skippable={waiting && why !== null}
      onNext={(answer) => {
        setWaited(false);
        answered.next(answer);
      }}
      onSkip={() => {
        setStopped(null);
        setWaited(false);
        answered.next();
      }}
      onFinish={answered.finish}
      onBack={onBack}
    >
      {waited && heard && unbegun && (
        <>
          <p className={styles.quiet}>Time to answer.</p>
          <Button
            onClick={once(() => {
              setWaited(false);
              record();
            })}
          >
            Start answer
          </Button>
        </>
      )}
      {waiting && !heard && (
        <>
          {why ? (
            <Notice className={styles.notice}>{STOPPED[why]}</Notice>
          ) : (
            <p className={styles.quiet}>
              You hear the sentence once. Then say it.
            </p>
          )}
          <Button onClick={once(play)}>
            {why === "failed" ? "Try again" : "Play sentence"}
          </Button>
        </>
      )}
    </SpeakingCard>
  );
}
