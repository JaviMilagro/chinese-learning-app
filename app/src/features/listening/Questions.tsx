// The questions of a clip, one at a time, answered for good (docs/listening.md
// §2, §3, §8).

import type { ReactNode } from "react";
import { SLOW_RATE } from "../../lib/audio";
import { duration as time, rate, times } from "../../lib/format";
import { byId } from "../../lib/levels";
import { answerTone, toneVariables } from "../../lib/theme";
import { Button } from "../../ui/Button";
import { useScreenHeading } from "../../ui/focus";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { QuizOption } from "../../ui/QuizOption";
import type { ClipPlayer } from "../../ui/useClipPlayer";
import { useExamPlayback } from "../../ui/useExamPlayback";
import { missedOf, type Attempt } from "./attempt";
import { evidenceOf, seconds, type Clip } from "./clips";
import { Pattern } from "./Pattern";
import styles from "./questions.module.css";

const LETTERS = ["A", "B", "C", "D"];
const HAN = /\p{Script=Han}/u;

function Bar({
  title,
  status,
  label,
  playing,
  disabled = false,
  onPlay,
  children,
}: {
  title: string;
  status: string;
  // The name of the play button.
  label: string;
  playing: boolean;
  disabled?: boolean;
  onPlay: () => void;
  // What stands at the end: the speed, or the plays left.
  children: ReactNode;
}) {
  return (
    <div className={styles.bar}>
      <button
        type="button"
        className={styles.play}
        // Not disabled, which would drop the focus to the page.
        aria-disabled={disabled || undefined}
        aria-label={label}
        onClick={(event) => {
          // The second tap of a double tap would pause it again.
          if (event.detail <= 1) onPlay();
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24">
          <path
            d={
              playing
                ? "M6 5h4.5v14H6zM13.5 5H18v14h-4.5z"
                : "M8 5.5v13l11-6.5-11-6.5z"
            }
          />
        </svg>
      </button>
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
          ? "Loading…"
          : player.failed
            ? "Could not play · tap play to try again"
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

// The clip and its spoken question, as the exam plays them for one item.
function ExamBar({ clip, spoken }: { clip: Clip; spoken: string | undefined }) {
  const plays = byId(clip.level).exam.listenPlays;
  const exam = useExamPlayback({
    clip: clip.audio.full,
    question: spoken,
    plays,
  });
  const { phase, play, quiet } = exam;
  const of = `${String(play)} of ${String(plays)}`;
  const left =
    phase === "done"
      ? 0
      : phase === "ready"
        ? plays
        : // Between two plays, the one to come is still to be heard.
          plays - play + (phase === "quiet" && !exam.spoken ? 1 : 0);
  const busy = phase === "playing" || phase === "quiet";
  return (
    <Bar
      title={clip.titleEn}
      status={
        // In the status line's own place, so that nothing moves.
        exam.waiting
          ? "Loading…"
          : {
              ready: `Exam · plays ${times(plays)}, no pause`,
              playing: `${exam.spoken ? "Question · play" : "Playing…"} ${of}`,
              quiet: exam.spoken
                ? `Question next · play ${of}`
                : `Pause before play ${of} · ${String(quiet)} s`,
              interrupted: "Interrupted · tap play to go on",
              failed: "Could not play · tap play to try again",
              done: `${String(plays)} of ${String(plays)} played · replay locked`,
            }[phase]
      }
      label={
        phase === "done"
          ? "Exam plays finished"
          : busy
            ? "Playing in exam conditions, no pause"
            : phase === "interrupted"
              ? "Go on with the clip"
              : "Start exam playback"
      }
      playing={false}
      disabled={busy || phase === "done"}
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
  number,
  picked,
  onPick,
}: {
  clip: Clip;
  player: ClipPlayer;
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
        <ExamBar clip={clip} spoken={question.spoken?.src} />
      ) : (
        <PracticeBar clip={clip} player={player} />
      )}
      <section className={styles.card}>
        <p className={styles.tag}>Question {number}</p>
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
        {heard ? (
          <p className={styles.hint}>Question is spoken in the audio</p>
        ) : (
          !exam &&
          question.promptPinyin && (
            <p lang="zh-Latn" className={styles.pinyin}>
              {question.promptPinyin}
            </p>
          )
        )}
      </section>
      <div role="group" aria-label="Answer choices" className={styles.options}>
        {question.options.map((option, i) => (
          <QuizOption
            key={option.text}
            letter={String(LETTERS[i])}
            text={option.text}
            chinese={HAN.test(option.text)}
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
        <div
          className={styles.feedback}
          style={toneVariables(answerTone[correct ? "correct" : "wrong"])}
        >
          <p className={styles.verdict}>
            {correct ? "Correct!" : "Missed — listen closely to this phrase:"}
          </p>
          <p lang="zh-CN" className={styles.quote}>
            {evidence.zh}
          </p>
          <p lang="zh-Latn" className={styles.quotePinyin}>
            {evidence.pinyin}
          </p>
          <p className={styles.note}>
            <Pattern text={question.grammarSummary} /> — {question.explanation}
          </p>
        </div>
      )}
    </>
  );
}

export function Questions({
  clip,
  player,
  attempt,
  onPick,
  onSkip,
  onNext,
  onBack,
  onResults,
}: {
  clip: Clip;
  player: ClipPlayer;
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
        number={number}
        picked={picked}
        onPick={onPick}
      />
      <Button
        variant={picked === undefined ? "neutral" : "primary"}
        onClick={(clicks) => {
          // The second click of a double tap would skip what comes next.
          if (clicks > 1) return;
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
