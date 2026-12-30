// The first step of a clip: listen with the text hidden, then reveal it step by
// step (docs/listening.md §2, §3).

import { useId } from "react";
import { times } from "../../lib/format";
import { byId } from "../../lib/levels";
import { once } from "../../lib/once";
import { sectionVariables } from "../../lib/theme";
import { AudioPlayer } from "../../ui/AudioPlayer";
import { Button } from "../../ui/Button";
import { Dock } from "../../ui/Dock";
import { useScreenHeading } from "../../ui/focus";
import { ProgressHeader } from "../../ui/ProgressHeader";
import type { ClipPlayer } from "../../ui/useClipPlayer";
import styles from "./clip.module.css";
import type { Clip } from "./clips";
import { Transcript, type Stage } from "./Transcript";

export function Listen({
  clip,
  player,
  stage,
  first,
  onStage,
  onBack,
  onAnswer,
}: {
  clip: Clip;
  player: ClipPlayer;
  stage: Stage;
  // The learner has completed no clip yet.
  first: boolean;
  onStage: (stage: Stage) => void;
  onBack: () => void;
  onAnswer: () => void;
}) {
  const heading = useScreenHeading(clip.titleEn);
  const level = byId(clip.level);
  const plays = level.exam.listenPlays;
  const hint = useId();

  return (
    <>
      <ProgressHeader
        backLabel="Back to Listening"
        onBack={onBack}
        label={`LISTEN · ${level.label}`}
        current={1}
        total={2}
        count="Step 1 / 2"
      />
      <section className={styles.card}>
        <div>
          <h1 ref={heading} tabIndex={-1} className={styles.title}>
            {clip.titleEn}
          </h1>
          <p className={styles.chinese}>
            <span lang="zh-CN">{clip.titleZh}</span> ·{" "}
            <span lang="zh-Latn">{clip.titlePinyin}</span>
          </p>
        </div>
        <div
          className={styles.exam}
          data-on={player.examOn || undefined}
          style={player.examOn ? sectionVariables("testme") : undefined}
        >
          <span className={styles.examText}>
            <strong>Exam conditions</strong>{" "}
            <span id={hint}>Plays {times(plays)} · no pause or text</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={player.examOn}
            aria-label="Exam conditions"
            aria-describedby={hint}
            className={styles.switch}
            onClick={(event) => {
              // The second tap of a double tap would switch it back.
              if (event.detail > 1) return;
              player.setExam(!player.examOn);
              if (!player.examOn) onStage(0);
            }}
          >
            <span />
          </button>
        </div>
        <AudioPlayer player={player} />
      </section>
      <Transcript
        lines={clip.lines}
        current={player.line}
        stage={stage}
        locked={player.locked}
        first={first}
        onStage={onStage}
      />
      <Dock long={stage > 0}>
        {/* Not the second tap of a double tap on the Review's buttons, which
            stood here. */}
        <Button onClick={once(onAnswer)}>
          Answer questions ({clip.questions.length})
        </Button>
      </Dock>
    </>
  );
}
