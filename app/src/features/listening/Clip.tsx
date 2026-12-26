// One clip: listen with the text hidden, then reveal it step by step
// (docs/listening.md §2, §3).

import { useEffect, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { useProfile, useReviewItems } from "../../data/functions";
import { prefetchClips } from "../../lib/audio";
import { byId, levelState } from "../../lib/levels";
import { Loading } from "../../ui/Loading";
import { SectionBackground } from "../../ui/SectionBackground";
import { useClipPlayer } from "../../ui/useClipPlayer";
import { useLeave } from "../../ui/useLeave";
import { clipById, recordingsOf, type Clip } from "./clips";
import { Listen } from "./Listen";
import type { Stage } from "./Transcript";

function Player({ clip }: { clip: Clip }) {
  const leave = useLeave("/listening");
  const player = useClipPlayer({
    clip: clip.audio.full,
    lines: clip.lines,
    plays: byId(clip.level).exam.listenPlays,
  });
  const [stage, setStage] = useState<Stage>(0);
  const rows = useReviewItems("clip");
  useEffect(() => {
    void prefetchClips(recordingsOf([clip]));
  }, [clip]);

  return (
    <SectionBackground section="listening">
      <Listen
        clip={clip}
        player={player}
        stage={stage}
        // Said until a first clip is completed (docs/listening.md §8).
        first={rows?.length === 0}
        onStage={setStage}
        onBack={leave}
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
