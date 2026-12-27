// One Listening item as the exam gives it (docs/test-me.md §6): the recording
// plays by itself, nothing pauses or repeats it, and there is no way back.

import { useEffect } from "react";
import { useCountdown } from "../../lib/countdown";
import { byId } from "../../lib/levels";
import { useExamPlayback } from "../../ui/useExamPlayback";
import { Button } from "../../ui/Button";
import { LOADING } from "../../ui/clipWords";
import { CloseButton } from "../../ui/CloseButton";
import { useScreenHeading } from "../../ui/focus";
import { bankOf } from "./bank";
import { Choices } from "./Choices";
import styles from "./mock.module.css";
import type { Paper } from "./paper";
import {
  ANSWER_SEC,
  answer,
  catchUp,
  heard,
  type Session,
  type Stage,
} from "./session";

const PARTS = ["一", "二", "三", "四"];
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
  const total = paper.form.items.length;
  const part = PARTS[Number(item.part[1]) - 1] ?? "";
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
  const left = useCountdown(closes ?? Number.MAX_SAFE_INTEGER);
  useEffect(() => {
    // Also with more left than a window has: the clock was set back.
    if (closes !== null && (left === 0 || left > ANSWER_SEC))
      change((now) => catchUp(paper, now, Date.now()));
  }, [closes, left, paper, change]);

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
      <header className={styles.top}>
        <CloseButton
          label="Leave the mock"
          className={styles.exit}
          onClick={onExit}
        />
        <div className={styles.where}>
          <p>
            <span>
              {byId(paper.form.level).label} ·{" "}
              <span lang="zh-CN">听力 第{part}部分</span>
            </span>
            <span lang="zh-CN">
              第 {number} / {total} 题
            </span>
          </p>
          <progress
            aria-label="Questions"
            className={styles.bar}
            value={number}
            max={total}
          />
        </div>
      </header>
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
            : bankOf(paper, item).map(({ letter, image }) => ({
                key: letter,
                image,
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
