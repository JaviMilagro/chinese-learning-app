// The questions of a clip, one at a time, answered for good (docs/listening.md
// §2, §3, §8).

import type { ReactNode } from "react";
import { SLOW_RATE } from "../../lib/audio";
import { duration as time, optionLetter, rate, times } from "../../lib/format";
import { byId } from "../../lib/levels";
import { hasHanzi } from "../../lib/pinyin";
import { AnswerCard, Verdict } from "../../ui/AnswerCard";
import { Button } from "../../ui/Button";
import {
  COULD_NOT_PLAY,
  examPlayName,
  examWords,
  LOADING,
} from "../../ui/clipWords";
import { PlayButton } from "../../ui/PlayButton";
import { useScreenHeading } from "../../ui/focus";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { QuizOption } from "../../ui/QuizOption";
import type { ClipPlayer } from "../../ui/useClipPlayer";
import type { useExamPlayback } from "../../ui/useExamPlayback";
import { missedOf, type Attempt } from "./attempt";
import { evidenceOf, seconds, type Clip } from "./clips";
import { Pattern } from "../../ui/Pattern";
import { tapCounts } from "../../lib/once";
import styles from "./questions.module.css";

type Exam = ReturnType<typeof useExamPlayback>;

function Bar({
  title,
  status,
  label,
  playing,
  busy = false,
  onPlay,
  children,
}: {
  title: string;
  status: string;
  // The name of the play button.
  label: string;
  playing: boolean;
  busy?: boolean;
  onPlay: () => void;
  // What stands at the end: the speed, or the plays left.
  children: ReactNode;
}) {
  return (
    <div className={styles.bar}>
      <PlayButton
        small
        label={label}
        playing={playing}
        busy={busy}
        onPlay={onPlay}
      />
      <span className={styles.about}>
        <strong>{title}</strong>
        <span role="status">{status}</span>
      </span>
      {children}
    </div>
  );
}

// The clip as practice plays it: the player of the first step, in small.
function PracticeBar({ clip, player }: { clip: Clip; player: ClipPlayer }) {
  const playing = player.state === "playing";
  const scale = player.slow ? SLOW_RATE : 1;
  const length = time(seconds(clip) / scale);
  const at = `${time(player.position / scale)} / ${length}`;
  return (
    <Bar
      title={clip.titleEn}
      status={
        player.waiting
          ? LOADING
          : player.failed
            ? COULD_NOT_PLAY
            : playing
              ? `Playing… ${at}`
              : player.state === "paused"
                ? `Paused · ${at}`
                : `Tap to replay clip · ${length}`
      }
      label={playing ? "Pause clip replay" : "Replay clip"}
      playing={playing}
      onPlay={player.toggle}
    >
      <button
        type="button"
        className={styles.speed}
        aria-pressed={player.slow}
        aria-label={`Slow speed, ${rate(SLOW_RATE)}`}
        onClick={player.toggleSpeed}
      >
        {rate(scale)}
      </button>
    </Bar>
  );
}

// The clip and its spoken question, as the exam plays them for one item. The
// plays are kept above, so that leaving the step gives none back.
function ExamBar({ clip, exam }: { clip: Clip; exam: Exam }) {
  const { phase, play, plays, quiet, spoken, left } = exam;
  const of = `${String(play)} of ${String(plays)}`;
  const words = () => {
    if (exam.waiting) return LOADING;
    if (phase === "ready") return `Exam · plays ${times(plays)}, no pause`;
    if (phase === "done")
      return `${String(plays)} of ${String(plays)} played · replay locked`;
    if (phase === "playing" && spoken) return `Question · play ${of}`;
    if (phase === "quiet" && spoken) return `Question next · play ${of}`;
    return examWords({ ...exam, quiet }) ?? "";
  };
  return (
    <Bar
      title={clip.titleEn}
      // In the status line's own place, so that nothing moves.
      status={words()}
      label={phase === "done" ? "Exam plays finished" : examPlayName(exam)}
      playing={false}
      busy={phase === "playing" || phase === "quiet" || phase === "done"}
      onPlay={exam.start}
    >
      <span className={styles.left}>
        {left} {left === 1 ? "play" : "plays"} left
      </span>
    </Bar>
  );
}

function Question({
  clip,
  player,
  asking,
  number,
  picked,
  onPick,
}: {
  clip: Clip;
  player: ClipPlayer;
  asking: Exam;
  // From 1.
  number: number;
  // Null: skipped. Undefined: not answered yet.
  picked: number | null | undefined;
  onPick: (option: number) => void;
}) {
  const heading = useScreenHeading(
    `Question ${String(number)} · ${clip.titleEn}`,
  );
  const question = clip.questions[number - 1];
  if (!question) return null;
  const exam = player.examOn;
  // In exam conditions a spoken question is only heard.
  const heard = exam && question.spoken !== undefined;
  const correct = picked === question.correct;
  const evidence = picked === undefined ? null : evidenceOf(clip, question);
  return (
    <>
      {exam ? (
        <ExamBar clip={clip} exam={asking} />
      ) : (
        <PracticeBar clip={clip} player={player} />
      )}
      <section className={styles.card}>
        <p className={styles.tag}>Question {number}</p>
        {!heard && !exam && question.promptPinyin && (
          <p lang="zh-Latn" className={styles.pinyin}>
            {question.promptPinyin}
          </p>
        )}
        <h1 ref={heading} tabIndex={-1} className={styles.prompt}>
          {heard ? (
            <>
              Listen to the spoken question (<span lang="zh-CN">问</span> ·{" "}
              <span lang="zh-Latn">wèn</span>: …)
            </>
          ) : (
            (question.promptEn ?? <span lang="zh-CN">{question.promptZh}</span>)
          )}
        </h1>
        {heard && (
          <p className={styles.hint}>Question is spoken in the audio</p>
        )}
      </section>
      <div role="group" aria-label="Answer choices" className={styles.options}>
        {question.options.map((option, i) => (
          <QuizOption
            key={option.text}
            letter={optionLetter(i)}
            text={option.text}
            chinese={hasHanzi(option.text)}
            pinyin={option.pinyin}
            chosen={picked === i}
            mark={
              picked === undefined
                ? undefined
                : i === question.correct
                  ? "correct"
                  : i === picked
                    ? "wrong"
                    : undefined
            }
            onPick={
              picked === undefined
                ? () => {
                    onPick(i);
                  }
                : undefined
            }
          />
        ))}
      </div>
      {evidence && (
        <AnswerCard correct={correct} className={styles.feedback}>
          <Verdict>
            {correct ? "Correct!" : "Missed — listen closely to this phrase:"}
          </Verdict>
          <p lang="zh-CN" className={styles.quote}>
            {evidence.zh}
          </p>
          <p lang="zh-Latn" className={styles.quotePinyin}>
            {evidence.pinyin}
          </p>
          <p className={styles.note}>
            <Pattern text={question.grammarSummary} /> — {question.explanation}
          </p>
        </AnswerCard>
      )}
    </>
  );
}

export function Questions({
  clip,
  player,
  asking,
  attempt,
  onPick,
  onSkip,
  onNext,
  onBack,
  onResults,
}: {
  clip: Clip;
  player: ClipPlayer;
  // The exam plays of the question shown.
  asking: Exam;
  attempt: Attempt;
  onPick: (option: number) => void;
  onSkip: () => void;
  onNext: () => void;
  onBack: () => void;
  onResults: () => void;
}) {
  const total = clip.questions.length;
  const number = attempt.index + 1;
  const picked = attempt.picks[attempt.index];
  const missed = missedOf(clip, attempt.picks).length;
  return (
    <>
      <ProgressHeader
        backLabel="Back to Player"
        onBack={onBack}
        label={`QUESTIONS · ${byId(clip.level).label}`}
        current={number}
        total={total}
      />
      <Question
        key={number}
        clip={clip}
        player={player}
        asking={asking}
        number={number}
        picked={picked}
        onPick={onPick}
      />
      <Button
        variant={picked === undefined ? "neutral" : "primary"}
        onClick={(clicks) => {
          // The second click of a double tap would skip what comes next.
          if (!tapCounts(clicks)) return;
          if (picked === undefined) onSkip();
          else if (number < total) onNext();
          else onResults();
        }}
      >
        {picked === undefined
          ? number < total
            ? "Skip to next question"
            : "Skip and see results"
          : number < total
            ? "Next question"
            : `See results & transcript (${String(total - missed)} / ${String(total)})`}
      </Button>
    </>
  );
}
