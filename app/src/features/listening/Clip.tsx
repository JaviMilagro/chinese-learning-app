// One clip: listen with the text hidden, then reveal it step by step
// (docs/listening.md §2, §3).

import { useEffect, useId, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { useProfile, useReviewItems } from "../../data/functions";
import { prefetchClips } from "../../lib/audio";
import { byId, levelState } from "../../lib/levels";
import { sectionVariables } from "../../lib/theme";
import { AudioPlayer } from "../../ui/AudioPlayer";
import { useScreenHeading } from "../../ui/focus";
import { Loading } from "../../ui/Loading";
import { ProgressHeader } from "../../ui/ProgressHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useClipPlayer } from "../../ui/useClipPlayer";
import { useLeave } from "../../ui/useLeave";
import styles from "./clip.module.css";
import { clipById, recordingsOf, type Clip } from "./clips";
import { Transcript, type Stage } from "./Transcript";

function Player({ clip }: { clip: Clip }) {
  const heading = useScreenHeading(clip.titleEn);
  const leave = useLeave("/listening");
  const level = byId(clip.level);
  const plays = level.exam.listenPlays;
  const player = useClipPlayer({
    clip: clip.audio.full,
    lines: clip.lines,
    plays,
  });
  const [stage, setStage] = useState<Stage>(0);
  const rows = useReviewItems("clip");
  const hint = useId();
  useEffect(() => {
    void prefetchClips(recordingsOf([clip]));
  }, [clip]);

  return (
    <SectionBackground section="listening">
      <ProgressHeader
        backLabel="Back to Listening"
        onBack={leave}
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
            <span id={hint}>
              Plays {plays === 1 ? "once" : "twice"} · no pause or text
            </span>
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
              if (!player.examOn) setStage(0);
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
        stage={player.locked ? 0 : stage}
        locked={player.locked}
        // Said until a first clip is completed (docs/listening.md §8).
        first={rows?.length === 0}
        onStage={setStage}
      />
    </SectionBackground>
  );
}

export function ClipScreen() {
  const [params] = useSearchParams();
  const highest = useProfile()?.highestUnlockedLevel;
  const clip = clipById(params.get("clip"));
  if (highest === undefined || highest === null) return <Loading />;
  // Only a clip of a level the learner can practise.
  if (!clip || levelState(clip.level, highest) !== "selectable")
    return <Navigate to="/listening" replace />;
  return <Player key={clip.id} clip={clip} />;
}
