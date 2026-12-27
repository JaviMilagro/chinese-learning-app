// Part 2 of HSK Speaking, describe a picture (docs/test-me-speaking.md §3.1):
// 15 seconds for each picture.

import { useEffect, useState } from "react";
import type { SpeakingSet } from "../../lib/content-types";
import { imageUrl } from "../../lib/media";
import { Button } from "../../ui/Button";
import { Notice } from "../../ui/focus";
import { Loading, SLOW_MS } from "../../ui/Loading";
import { SpeakingCard } from "./SpeakingCard";
import styles from "./speaking.module.css";
import { once } from "../../lib/once";
import { useAnswers, type Answer } from "./useAnswers";
import { useRecording, type Send } from "./useRecording";

const DESCRIBE_SECONDS = 15;
const WARNINGS = [5, 3];
// The exam's own words, in Chinese only (§3.2).
const ASKED = "请看这张照片，说一说你看到了什么。";

export function Part2({
  level,
  items,
  send,
  onDone,
  onBack,
}: {
  level: number;
  items: SpeakingSet["pictures"];
  send: Send;
  // The answers given, one for each picture that was not skipped.
  onDone: (answers: Answer[], capped?: boolean) => void;
  onBack: () => void;
}) {
  const recording = useRecording({ seconds: DESCRIBE_SECONDS, send });
  const { state, record, reset } = recording;
  const answered = useAnswers(items, reset, onDone);
  const { item } = answered;
  // "slow": it may still come.
  const [picture, setPicture] = useState<
    "loading" | "slow" | "shown" | "broken"
  >("loading");
  // Raised to ask for the picture again. The address changes with it, or a
  // request still hanging would be waited on instead of a new one made.
  const [attempt, setAttempt] = useState(0);
  const idle = state.phase === "idle";
  // What can only be tried again or skipped, and why.
  const missing =
    picture === "broken"
      ? "The picture could not be loaded."
      : picture === "slow"
        ? "The picture is taking a long time."
        : null;

  useEffect(() => {
    if (picture !== "loading") return;
    const timer = setTimeout(() => {
      setPicture("slow");
    }, SLOW_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [picture, item.id, attempt]);

  const next = (answer?: Parameters<typeof answered.next>[0]) => {
    if (!answered.next(answer)) return;
    setPicture("loading");
    setAttempt(0);
  };

  return (
    <SpeakingCard
      level={level}
      part={2}
      noun="picture"
      index={answered.index}
      count={answered.count}
      recording={recording}
      warnings={WARNINGS}
      changes={picture}
      shown={
        <>
          <p lang="zh-CN" className={styles.asked}>
            {ASKED}
          </p>
          {/* A broken picture would show its description, which is the answer. */}
          {picture !== "broken" && (
            <img
              key={`${item.id} ${String(attempt)}`}
              className={styles.picture}
              src={`${imageUrl(item.image)}${attempt ? `?again=${String(attempt)}` : ""}`}
              alt={item.alt}
              onLoad={() => {
                setPicture("shown");
              }}
              onError={() => {
                setPicture("broken");
              }}
            />
          )}
        </>
      }
      retry={{ label: "Record again", act: record }}
      skippable={idle && missing !== null}
      onNext={next}
      onSkip={() => {
        next();
      }}
      onFinish={answered.finish}
      onBack={onBack}
    >
      {idle && picture === "shown" && (
        <Button onClick={once(record)}>Start recording</Button>
      )}
      {idle && picture === "loading" && <Loading />}
      {idle && missing && (
        <>
          <Notice className={styles.notice}>{missing}</Notice>
          <Button
            onClick={once(() => {
              setPicture("loading");
              setAttempt(attempt + 1);
            })}
          >
            Try again
          </Button>
        </>
      )}
    </SpeakingCard>
  );
}
