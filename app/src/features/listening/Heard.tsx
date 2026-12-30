// Hear again: the clips of the level already heard, finished last first
// (docs/listening.md §3).

import { useEffect } from "react";
import { Navigate } from "react-router";
import { useProfile } from "../../data/functions";
import { capitalize, duration } from "../../lib/format";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { seconds } from "./clips";
import { ClipRows } from "./ClipRows";
import { ago, byKey, finishedAt, longestAgo } from "./next";
import { useShelf } from "./useShelf";

function Clips({ level }: { level: number }) {
  const shelf = useShelf(level);
  if (!shelf) return <Loading />;
  const { clips, rows, finished, now } = shelf;
  const items = byKey(rows);
  const oldestFirst = longestAgo(items, finished);
  const heard = clips
    .filter((clip) => items.has(clip.id))
    .toSorted((a, b) => oldestFirst(b, a));
  if (heard.length === 0) return <Navigate to="/listening" replace />;
  return (
    <ClipRows
      label="Heard clips"
      clips={heard}
      shelf={shelf}
      from={{}}
      first={10}
      end={(clip) =>
        `${capitalize(ago(finishedAt(clip.id, items, finished), now))} · ${duration(seconds(clip))}`
      }
    />
  );
}

export function HeardScreen() {
  const leave = useLeave("/listening");
  const level = useProfile()?.hskLevel;
  useEffect(() => {
    scrollTo(0, 0);
  }, []);
  return (
    <SectionBackground section="listening">
      <ScreenHeader
        backLabel="Back to Listening"
        onBack={() => {
          leave();
        }}
        title="Hear again"
      />
      {level ? <Clips key={level} level={level} /> : <Loading />}
    </SectionBackground>
  );
}
