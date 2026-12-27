// Part 1 of HSK Speaking, listen and repeat (docs/test-me-speaking.md §3.1):
// each sentence is heard once, with no text, and said again within 10 seconds.

import { useEffect, useState } from "react";
import type { SpeakingSet } from "../../lib/content-types";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/focus";
import { useExamPlayback } from "../../ui/useExamPlayback";
import { AnswerCard } from "./AnswerCard";
import styles from "./speaking.module.css";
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
  onDone: (answers: Answer[]) => void;
  onBack: () => void;
}) {
  // The sentence was asked to play.
  const [asked, setAsked] = useState(false);
  const [stopped, setStopped] = useState<keyof typeof STOPPED | null>(null);
  const recording = useRecording({ seconds: REPEAT_SECONDS, send });
  const { state, prepare, record, release, reset } = recording;
  const answered = useAnswers(items, reset, onDone);
  const playback = useExamPlayback({ clip: answered.item.audio, plays: 1 });

  const heard = playback.phase === "done";
  const playing = playback.phase === "playing";
  const interrupted = playback.phase === "interrupted";
  // The browser refused to start the sound.
  const blocked = asked && playback.phase === "ready";

  // The sentence has ended: the answer begins.
  useEffect(() => {
    if (heard && state.phase === "ready") record();
  }, [heard, state.phase, record]);

  // The app was left in the middle of the sentence.
  useEffect(() => {
    if (!playing) return;
    const hidden = () => {
      if (document.visibilityState === "hidden") setStopped("left");
    };
    document.addEventListener("visibilitychange", hidden);
    return () => {
      document.removeEventListener("visibilitychange", hidden);
    };
  }, [playing]);

  // A sentence not heard whole, or one during which the microphone was lost,
  // is heard again from its start.
  const spoilt = state.phase === "trouble" && playing;
  if ((interrupted || blocked) && !stopped)
    setStopped(interrupted && playback.heard ? "cut" : "failed");
  if ((interrupted || blocked || spoilt) && asked) setAsked(false);
  const failed = playback.phase === "failed" || stopped === "failed";
  const restart = playback.reset;
  useEffect(() => {
    if (interrupted || spoilt) restart();
  }, [interrupted, spoilt, restart]);

  // No sentence is coming: the microphone is let go.
  useEffect(() => {
    if (failed || stopped) release();
  }, [failed, stopped, release, state.phase]);

  const play = () => {
    setStopped(null);
    void prepare().then((open) => {
      if (!open) return;
      setAsked(true);
      playback.start();
    });
  };

  const leave = () => {
    setAsked(false);
    setStopped(null);
  };

  // The sentence still has to be heard.
  const waiting =
    (state.phase === "idle" || state.phase === "ready") && !playing;
  const why = failed ? "failed" : stopped;

  return (
    <AnswerCard
      level={level}
      part={1}
      noun="sentence"
      index={answered.index}
      count={answered.count}
      recording={recording}
      warnings={WARNINGS}
      listening={playing}
      retry={
        heard
          ? { label: "Record again", act: record }
          : { label: "Try again", act: play }
      }
      skippable={waiting && why !== null}
      onNext={(answer) => {
        leave();
        answered.next(answer);
      }}
      onSkip={() => {
        leave();
        answered.next();
      }}
      onFinish={answered.finish}
      onBack={onBack}
    >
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
    </AnswerCard>
  );
}
