// One clip, in three steps: listen, answer, review (docs/listening.md §2, §3).

import { useEffect, useState } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import {
  noteFinished,
  putReviews,
  useFinishedClips,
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
import { finish, missedOf, newAttempt, type Attempt } from "./attempt";
import {
  clipAddress,
  clipById,
  clipsToReview,
  recordingsOf,
  type Clip,
} from "./clips";
import { Listen } from "./Listen";
import { Questions } from "./Questions";
import { aheadOf, byKey, finishedAt, nextClip } from "./next";
import type { Origin } from "./origin";
import { Review } from "./Review";
import { useClipsOfLevel, useFetchAhead, useStored } from "./useShelf";

type Step = "listen" | "questions" | "review";

// Exam conditions, kept from one clip to the next.
interface Exam {
  on: boolean;
  set: (on: boolean) => void;
}

// The clip offered after this one, and the recordings to have for later
// (docs/listening.md §3, §8).
function useAfter(clip: Clip, rows: readonly ReviewItem[], ended: boolean) {
  const clips = useClipsOfLevel(clip.level);
  const finished = useFinishedClips();
  const stored = useStored(clips);
  const from = (useLocation().state ?? {}) as Origin;
  const now = new Date();
  // The clip just finished may not be in either yet.
  const done = finished && {
    ...finished,
    [clip.id]: finished[clip.id] ?? { at: now.toISOString(), missed: false },
  };
  useFetchAhead(ended && done ? aheadOf(clips, rows, done, now) : []);
  if (!ended || !finished || stored === undefined) return undefined;
  const items = byKey(rows);
  const due =
    from.review &&
    clipsToReview(
      clips.filter((each) => stored === null || stored.has(each.id)),
      items,
      now,
    ).find(
      (each) =>
        each.id !== clip.id &&
        new Date(finishedAt(each.id, items, finished)).toDateString() !==
          now.toDateString(),
    );
  const next =
    due ||
    nextClip(
      clips,
      rows,
      finished,
      { topic: from.topic, stored, justDone: clip.id },
      now,
    );
  return next && next.id !== clip.id ? { clip: next, from } : undefined;
}

function Player({
  clip,
  rows,
  exam,
}: {
  clip: Clip;
  rows: readonly ReviewItem[];
  exam: Exam;
}) {
  const navigate = useNavigate();
  const leave = useLeave("/listening");
  const player = useClipPlayer({
    clip: clip.audio.full,
    lines: clip.lines,
    plays: byId(clip.level).exam.listenPlays,
    examFirst: exam.on,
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
  const after = useAfter(clip, rows, step === "review");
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
    const now = new Date();
    const done = finish(next, clip, now);
    void putReviews(done.writes);
    void noteFinished(clip.id, {
      at: now.toISOString(),
      missed: missedOf(clip, next.picks).length > 0,
    });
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
              exam.set(on);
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
          exam={player.examOn}
          next={after?.clip}
          onNext={() => {
            if (!after) return;
            scrollTo(0, 0);
            // In this one's place: Back still leads where the learner started.
            void navigate(clipAddress(after.clip.id), {
              replace: true,
              state: after.from,
            });
          }}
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

function WithRows({ clip, exam }: { clip: Clip; exam: Exam }) {
  // An attempt is judged by the row as it begins, so the rows come first.
  const rows = useReviewItems("clip");
  return rows ? <Player clip={clip} rows={rows} exam={exam} /> : <Loading />;
}

export function ClipScreen() {
  const [params] = useSearchParams();
  // Off again after a reload, or once the learner leaves the clip screens.
  const [examOn, setExamOn] = useState(false);
  const highest = useProfile()?.highestUnlockedLevel;
  const clip = clipById(params.get("clip"));
  if (highest === undefined || highest === null) return <Loading />;
  // Only a clip of a level the learner can practise.
  if (!clip || levelState(clip.level, highest) !== "selectable")
    return <Navigate to="/listening" replace />;
  return (
    <WithRows key={clip.id} clip={clip} exam={{ on: examOn, set: setExamOn }} />
  );
}
