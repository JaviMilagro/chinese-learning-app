// One topic of the level: its next clip, then the rest of it
// (docs/listening.md §3).

import { useEffect } from "react";
import { Navigate, useSearchParams } from "react-router";
import { useProfile } from "../../data/functions";
import { duration } from "../../lib/format";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { seconds } from "./clips";
import { ClipRows } from "./ClipRows";
import {
  byKey,
  byLength,
  isMissed,
  longestAgo,
  nextClip,
  reasonOf,
} from "./next";
import { NextCard } from "./NextCard";
import { TOPICS, topicOf, type Topic } from "./topics";
import { useClipsOfLevel, useShelf } from "./useShelf";
import styles from "./hub.module.css";

function Clips({ level, topic }: { level: number; topic: Topic }) {
  const shelf = useShelf(level);
  if (!shelf) return <Loading />;
  const { clips, rows, finished, stored, now } = shelf;
  const items = byKey(rows);
  const next = nextClip(
    clips,
    rows,
    finished,
    { topic: topic.slug, stored },
    now,
  );
  const of = clips.filter((clip) => topicOf(clip) === topic);
  const heard = of.filter((clip) => items.has(clip.id));
  const ago = longestAgo(items, finished);
  const missed = (id: string) => isMissed(id, items, finished);
  // Not heard shortest first, then missed, then heard longest ago first.
  const rest = [
    ...of.filter((clip) => !items.has(clip.id)).toSorted(byLength),
    ...heard.filter((clip) => missed(clip.id)).toSorted(ago),
    ...heard.filter((clip) => !missed(clip.id)).toSorted(ago),
  ].filter((clip) => clip !== next);
  return (
    <>
      <p className={styles.sofar}>
        {heard.length} of {of.length} heard
      </p>
      <NextCard
        label={`Next clip in ${topic.name}`}
        clip={next}
        reason={next ? reasonOf(next, clips, rows, finished, now) : ""}
        from={{ topic: topic.slug }}
      />
      <ClipRows
        label={`${topic.name} clips`}
        clips={rest}
        shelf={shelf}
        from={{ topic: topic.slug }}
        first={6}
        allUpTo={8}
        end={(clip) => duration(seconds(clip))}
      />
    </>
  );
}

function AtLevel({ level, slug }: { level: number; slug: string | null }) {
  const leave = useLeave("/listening");
  const clips = useClipsOfLevel(level);
  const topic = TOPICS.find((each) => each.slug === slug);
  // Only a topic the level has.
  if (!topic || !clips.some((clip) => topicOf(clip) === topic))
    return <Navigate to="/listening" replace />;
  return (
    <>
      <ScreenHeader
        backLabel="Back to Listening"
        onBack={() => {
          leave();
        }}
        title={topic.name}
        documentTitle={`${topic.name} · Listening`}
      />
      <Clips level={level} topic={topic} />
    </>
  );
}

export function TopicScreen() {
  const [params] = useSearchParams();
  const level = useProfile()?.hskLevel;
  useEffect(() => {
    scrollTo(0, 0);
  }, []);
  return (
    <SectionBackground section="listening">
      {level ? <AtLevel level={level} slug={params.get("t")} /> : <Loading />}
    </SectionBackground>
  );
}
