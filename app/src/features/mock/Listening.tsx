// One Listening item as the exam gives it (docs/test-me.md §6): the recording
// plays by itself, nothing pauses or repeats it, and there is no way back.

import { useEffect } from "react";
import { useExamPlayback } from "../../ui/useExamPlayback";
import { Button } from "../../ui/Button";
import { LOADING } from "../../ui/clipWords";
import { useScreenHeading } from "../../ui/focus";
import { bankOf } from "./bank";
import { Choices } from "./Choices";
import { ExamHeader } from "./ExamHeader";
import styles from "./mock.module.css";
import type { Paper } from "./paper";
import { ANSWER_SEC, answer, heard, type Session, type Stage } from "./session";
import { useDue } from "./useDue";

const ASKS: Partial<Record<string, string>> = {
  listen_pic_choice: "听句子，选图片",
  listen_pic_match: "听对话，选图片",
  listen_q_reply: "听问题，选回答",
  listen_text_choice: "听一听，选答案",
};

export function Listening({
  paper,
  session,
  stage,
  change,
  onExit,
}: {
  paper: Paper;
  session: Session;
  stage: Extract<Stage, { at: "listening" }>;
  change: (to: (session: Session) => Session) => void;
  onExit: () => void;
}) {
  const step = paper.steps[stage.step];
  if (!step) throw new Error(`No item ${String(stage.step)} to hear`);
  const { item, clip, question, plays, gapSec } = step;
  const exam = useExamPlayback({
    clip,
    question,
    plays,
    gapSec,
    done: stage.heard,
  });
  const number = stage.step + 1;
  const heading = useScreenHeading(`Listening, question ${String(number)}`);

  const { phase, done } = exam;
  useEffect(() => {
    change((now) => heard(paper, now, done, Date.now()));
  }, [done, paper, change]);

  // It starts by itself. Where the browser refuses, the button below does.
  const { start } = exam;
  useEffect(() => {
    // Not at once: a screen that is put up twice would stop its own sound.
    const soon = setTimeout(start);
    return () => {
      clearTimeout(soon);
    };
  }, [start]);

  const { closes } = stage;
  const left = useDue(paper, change, closes, ANSWER_SEC);

  const playing = `Playing ${String(exam.play)} of ${String(plays)}`;
  const status = {
    ready: "Ready",
    playing: exam.waiting ? LOADING : playing,
    quiet: "Pause",
    interrupted: "Paused",
    failed: "Audio paused: it could not be played",
    done: "Answer now",
  }[phase];
  const go = {
    ready: "Start the recording",
    playing: null,
    quiet: null,
    interrupted: "Continue",
    failed: "Retry clip",
    done: null,
  }[phase];

  return (
    <>
      <ExamHeader
        paper={paper}
        item={item}
        numbers={String(number)}
        reached={number}
        onExit={onExit}
      />
      <section className={styles.card}>
        <h1 ref={heading} tabIndex={-1} lang="zh-CN" className={styles.ask}>
          第 {number} 题 · {ASKS[item.type]}
        </h1>
        <p role="status" className={styles.status}>
          {status}
          {/* Seen, but not read out one by one. */}
          {phase === "done" && closes !== null && (
            <span aria-hidden="true"> · {left}s</span>
          )}
        </p>
        {go && (
          <Button
            onClick={() => {
              // The button goes with the tap: the focus stays on the question.
              heading.current?.focus();
              start();
            }}
          >
            {go}
          </Button>
        )}
      </section>
      <Choices
        item={item}
        options={
          item.options.length > 0
            ? item.options
            : bankOf(paper, item).map(({ letter, image, alt }) => ({
                key: letter,
                image,
                alt,
              }))
        }
        chosen={session.answers[item.itemId]}
        onPick={(key) => {
          change((now) => answer(paper, now, item.itemId, key, Date.now()));
        }}
      />
    </>
  );
}
