// How an attempt went: the score, and the transcript with what was missed
// (docs/listening.md §3, §8).

import { useId, useState } from "react";
import { audioUrl, useAudio } from "../../lib/audio";
import { duration, optionLetter } from "../../lib/format";
import { byId } from "../../lib/levels";
import { hasHanzi } from "../../lib/pinyin";
import { formatDue } from "../../lib/srs";
import { Button } from "../../ui/Button";
import { Chips } from "../../ui/Chips";
import { LOADING } from "../../ui/clipWords";
import { Dock } from "../../ui/Dock";
import { useScreenHeading } from "../../ui/focus";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { TranscriptLine } from "../../ui/TranscriptLine";
import { usePauseWhenHidden } from "../../ui/useClipPlayer";
import { useNow } from "../../ui/useNow";
import { missedOf, type Attempt } from "./attempt";
import { markedLines, seconds, type Clip } from "./clips";
import { Pattern } from "../../ui/Pattern";
import styles from "./review.module.css";

// The right answer of a question the learner gave none.
function Answer({ question }: { question: Clip["questions"][number] }) {
  const text = question.options[question.correct]?.text ?? "";
  return (
    <>
      The answer is {optionLetter(question.correct)},{" "}
      <span lang={hasHanzi(text) ? "zh-CN" : undefined}>{text}</span>.{" "}
    </>
  );
}

function schedule(
  { rated, dueAt }: NonNullable<Attempt["result"]>,
  missed: number,
  now: Date,
) {
  const due = formatDue(dueAt, now);
  if (!rated)
    return missed > 0
      ? `Practice only · due again ${due}`
      : `Practice only · next review ${due}`;
  return missed > 0
    ? `Added to review · due ${due}`
    : `Scheduled for review · due ${due}`;
}

export function Review({
  clip,
  picks,
  result,
  onLeave,
  onAgain,
  onNext,
  next,
  exam,
}: {
  clip: Clip;
  picks: Attempt["picks"];
  result: NonNullable<Attempt["result"]>;
  onLeave: () => void;
  onAgain: () => void;
  onNext: () => void;
  // The clip offered next, if there is one.
  next: Clip | undefined;
  // Exam conditions are on.
  exam: boolean;
}) {
  const total = clip.questions.length;
  const missed = missedOf(clip, picks);
  const score = total - missed.length;
  const title =
    missed.length === 0
      ? "Perfect listening!"
      : score * 2 >= total
        ? "Good listening!"
        : "Listening review";
  const heading = useScreenHeading(title);
  const now = useNow(result);
  const [missedOnly, setMissedOnly] = useState(false);
  const [english, setEnglish] = useState(false);
  const transcript = useId();
  const audio = useAudio();
  usePauseWhenHidden(audio.stop);
  // The line last asked for.
  const [asked, setAsked] = useState<{ id: number; failed: boolean } | null>(
    null,
  );
  const sounding = audio.playing ? asked?.id : undefined;

  const marks = clip.lines.map((line) => ({
    line,
    missed: missed.filter((question) =>
      markedLines(clip, question).includes(line.id),
    ),
  }));
  const shown = missedOnly
    ? marks.filter((mark) => mark.missed.length > 0)
    : marks;

  const replay = async (id: number) => {
    const src = clip.audio.lines[String(id)];
    if (sounding === id || src === undefined) {
      audio.stop();
      return;
    }
    setAsked({ id, failed: false });
    const played = await audio.play(audioUrl(src));
    if (played === "failed" || played === "blocked")
      setAsked({ id, failed: true });
  };

  return (
    <>
      <ProgressHeader
        backLabel="Back to Listening"
        onBack={onLeave}
        label={`REVIEW · ${byId(clip.level).label}`}
        current={1}
        total={1}
        count="Complete"
      />
      <section className={styles.card}>
        <p className={styles.score}>
          <strong>
            {score}/{total}
          </strong>{" "}
          {Math.round((score / total) * 100)}%
        </p>
        <h1 ref={heading} tabIndex={-1} className={styles.title}>
          {title}
        </h1>
        <p className={styles.quiet}>
          {clip.titleEn} · <span lang="zh-CN">{clip.titleZh}</span> (
          <span lang="zh-Latn">{clip.titlePinyin}</span>)
        </p>
        <p className={styles.due}>{schedule(result, missed.length, now)}</p>
      </section>
      <div className={styles.tools}>
        {missed.length > 0 && (
          <Chips
            label="Lines shown"
            options={[
              ["all", `All (${String(marks.length)})`],
              [
                "missed",
                `Missed (${String(marks.filter((mark) => mark.missed.length > 0).length)})`,
              ],
            ]}
            value={missedOnly ? "missed" : "all"}
            onPick={(value) => {
              setMissedOnly(value === "missed");
            }}
          />
        )}
        <button
          type="button"
          className={styles.chip}
          aria-expanded={english}
          aria-controls={transcript}
          onClick={() => {
            setEnglish(!english);
          }}
        >
          English
        </button>
      </div>
      <p role="status" className={styles.quiet}>
        {asked?.failed || audio.broken
          ? "Could not play · tap the speaker to try again"
          : audio.waiting
            ? LOADING
            : sounding === undefined
              ? "Tap speaker to replay"
              : `Playing… · Line ${String(sounding)}`}
      </p>
      <ul id={transcript} className={styles.lines}>
        {shown.map(({ line, missed }) => (
          <TranscriptLine
            key={line.id}
            speaker={line.speaker}
            zh={line.zh}
            pinyin={line.pinyin}
            english={english ? line.english : undefined}
            current={sounding === line.id}
            marked={missed.length > 0}
            mark={
              missed.find((question) => question.evidenceRange)
                ?.evidenceRange ?? undefined
            }
            action={
              <button
                type="button"
                className={styles.replay}
                aria-label={
                  sounding === line.id
                    ? `Stop replaying line ${String(line.id)}`
                    : `Replay line ${String(line.id)}`
                }
                onClick={(event) => {
                  // The second tap of a double tap would stop it again.
                  if (event.detail <= 1) void replay(line.id);
                }}
              >
                <svg aria-hidden="true" viewBox="0 0 24 24">
                  <path d="M4 9v6h4l5 4V5L8 9H4zm12-1a5 5 0 010 8" />
                </svg>
              </button>
            }
          >
            {missed.map((question) => {
              const number = clip.questions.indexOf(question) + 1;
              const skipped = picks[number - 1] === null;
              return (
                <span key={question.id} className={styles.why}>
                  <strong>
                    {skipped ? "Skipped" : "Missed"} · Q{number}
                  </strong>{" "}
                  {skipped && <Answer question={question} />}
                  <Pattern text={question.grammarSummary} /> —{" "}
                  {question.explanation}
                </span>
              );
            })}
          </TranscriptLine>
        ))}
      </ul>
      <Dock long>
        {next && (
          <p className={styles.next}>
            Next: <strong>{next.titleEn}</strong> · {duration(seconds(next))}
            {exam && " · Exam conditions"}
          </p>
        )}
        <div className={styles.actions}>
          {/* The second tap of a double tap does nothing. */}
          <Button
            variant={next ? "secondary" : "primary"}
            onClick={(clicks) => {
              if (clicks <= 1) onAgain();
            }}
          >
            Listen again
          </Button>
          {next && (
            <Button
              onClick={(clicks) => {
                if (clicks <= 1) onNext();
              }}
            >
              Next clip
            </Button>
          )}
        </div>
      </Dock>
    </>
  );
}
