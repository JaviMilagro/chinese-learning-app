// One clip, in three steps: listen, answer, review (docs/listening.md §2, §3).

import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import {
  putReviews,
  useProfile,
  useReviewItems,
  type ReviewItem,
} from "../../data/functions";
import { prefetchClips } from "../../lib/audio";
import { byId, levelState } from "../../lib/levels";
import { Loading } from "../../ui/Loading";
import { SectionBackground } from "../../ui/SectionBackground";
import { useClipPlayer } from "../../ui/useClipPlayer";
import { useExamPlayback } from "../../ui/useExamPlayback";
import { useLeave } from "../../ui/useLeave";
import { finish, newAttempt, type Attempt } from "./attempt";
import { clipById, recordingsOf, type Clip } from "./clips";
import { Listen } from "./Listen";
import { Questions } from "./Questions";
import { Review } from "./Review";

type Step = "listen" | "questions" | "review";

function Player({ clip, rows }: { clip: Clip; rows: readonly ReviewItem[] }) {
  const leave = useLeave("/listening");
  const player = useClipPlayer({
    clip: clip.audio.full,
    lines: clip.lines,
    plays: byId(clip.level).exam.listenPlays,
  });
  const row = () => rows.find((item) => item.itemKey === clip.id) ?? null;
  const [step, setStep] = useState<Step>("listen");
  const [attempt, setAttempt] = useState(() => newAttempt(row(), new Date()));
  // The layer shown now.
  const [stage, setStage] = useState(attempt.stage);
  // The exam plays of the question shown, kept while the step is left.
  const asking = useExamPlayback({
    clip: clip.audio.full,
    question: clip.questions[attempt.index]?.spoken?.src,
    plays: byId(clip.level).exam.listenPlays,
  });
  useEffect(() => {
    void prefetchClips(recordingsOf([clip]));
  }, [clip]);
  if (player.heardSlowly && !attempt.slow)
    setAttempt({ ...attempt, slow: true });

  const go = (to: Step) => {
    setStep(to);
    scrollTo(0, 0);
  };
  // An answer, or null for a question skipped. The last one ends the attempt.
  const answered = (option: number | null): Attempt => {
    const next = { ...attempt, picks: [...attempt.picks, option] };
    if (next.picks.length < clip.questions.length) return next;
    // The one time an attempt writes.
    const done = finish(next, clip, new Date());
    void putReviews(done.writes);
    return { ...next, result: done.result };
  };
  const skip = () => {
    const next = answered(null);
    player.rewind();
    asking.reset();
    if (next.result) {
      setAttempt(next);
      go("review");
    } else {
      setAttempt({ ...next, index: next.index + 1 });
      scrollTo(0, 0);
    }
  };

  return (
    <SectionBackground section="listening">
      {step === "listen" && (
        <Listen
          clip={clip}
          player={{
            ...player,
            // Switching gives the questions their plays again too.
            setExam: (on) => {
              asking.reset();
              player.setExam(on);
            },
          }}
          stage={stage}
          // Said until a first clip is completed (docs/listening.md §8).
          first={rows.length === 0}
          onStage={(shown) => {
            setStage(shown);
            if (shown > attempt.stage) setAttempt({ ...attempt, stage: shown });
          }}
          onBack={leave}
          onAnswer={() => {
            // Exam plays still to come would sound over the questions.
            if (player.locked) player.exam.hold();
            else player.pause();
            go("questions");
          }}
        />
      )}
      {step === "questions" && (
        <Questions
          clip={clip}
          player={player}
          asking={asking}
          attempt={attempt}
          onPick={(option) => {
            setAttempt(answered(option));
          }}
          onSkip={skip}
          onNext={() => {
            player.rewind();
            asking.reset();
            setAttempt({ ...attempt, index: attempt.index + 1 });
            scrollTo(0, 0);
          }}
          onBack={() => {
            player.pause();
            asking.hold();
            go("listen");
          }}
          onResults={() => {
            player.pause();
            asking.hold();
            go("review");
          }}
        />
      )}
      {step === "review" && attempt.result && (
        <Review
          clip={clip}
          picks={attempt.picks}
          result={attempt.result}
          onLeave={leave}
          onAgain={() => {
            setAttempt(newAttempt(row(), new Date()));
            setStage(0);
            asking.reset();
            player.setExam(player.examOn);
            go("listen");
          }}
        />
      )}
    </SectionBackground>
  );
}

function WithRows({ clip }: { clip: Clip }) {
  // An attempt is judged by the row as it begins, so the rows come first.
  const rows = useReviewItems("clip");
  return rows ? <Player clip={clip} rows={rows} /> : <Loading />;
}

export function ClipScreen() {
  const [params] = useSearchParams();
  const highest = useProfile()?.highestUnlockedLevel;
  const clip = clipById(params.get("clip"));
  if (highest === undefined || highest === null) return <Loading />;
  // Only a clip of a level the learner can practise.
  if (!clip || levelState(clip.level, highest) !== "selectable")
    return <Navigate to="/listening" replace />;
  return <WithRows key={clip.id} clip={clip} />;
}
