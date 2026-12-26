// The Listening hub (docs/listening.md §3).

import { useEffect } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { setLevel, useProfile, useReviewItems } from "../../data/functions";
import { prefetchClips, SLOW_RATE } from "../../lib/audio";
import { duration, lockHint, plural, rate } from "../../lib/format";
import { byId } from "../../lib/levels";
import { ChevronRight } from "../../ui/Chevron";
import { useMessage } from "../../ui/focus";
import { LevelPicker } from "../../ui/LevelPicker";
import { Loading } from "../../ui/Loading";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { SegmentedTabs } from "../../ui/SegmentedTabs";
import { StatusTag } from "../../ui/StatusTag";
import { useNow } from "../../ui/useNow";
import { Replay } from "../../ui/Replay";
import {
  clipAddress,
  clipsOfLevel,
  clipStatus,
  clipsToReview,
  recordingsOf,
  seconds,
  TYPES,
  typesOf,
  type Clip,
} from "./clips";
import { Check, Headphones, Play } from "./icons";
import styles from "./hub.module.css";

function ClipCard({
  clip,
  state,
  recommended,
}: {
  clip: Clip;
  state: ReturnType<typeof clipStatus>;
  recommended: boolean;
}) {
  return (
    <li>
      <Link
        to={clipAddress(clip.id)}
        className={styles.clip}
        data-recommended={recommended || undefined}
      >
        <span className={styles.meta}>
          <span>
            {TYPES[clip.type].one} · {duration(seconds(clip))} ·{" "}
            {plural(clip.questions.length, "question")}
          </span>{" "}
          {state ? (
            <StatusTag status={state} />
          ) : (
            <span className={styles.state}>
              {recommended ? "Recommended" : "Unplayed"}
            </span>
          )}
        </span>{" "}
        <span className={styles.body}>
          <span className={styles.titles}>
            <strong>{clip.titleEn}</strong>{" "}
            <span className={styles.chinese}>
              <span lang="zh-CN">{clip.titleZh}</span> ·{" "}
              <span lang="zh-Latn">{clip.titlePinyin}</span>
            </span>
          </span>
          <span className={styles.play}>
            <Play />
          </span>
        </span>
      </Link>
    </li>
  );
}

function ReviewCard({
  level,
  waiting,
}: {
  level: number;
  waiting: readonly Clip[];
}) {
  const [first] = waiting;
  if (!first)
    return (
      <div className={styles.review} data-review>
        <span className={styles.done}>
          <Check />
        </span>
        <span className={styles.titles}>
          <strong>All caught up</strong>{" "}
          <span>No {byId(level).label} clips are due</span>
        </span>
      </div>
    );
  return (
    <Link to={clipAddress(first.id)} className={styles.review} data-review>
      <span className={styles.again}>
        <Replay />
      </span>
      <span className={styles.titles}>
        <strong>Clips to review</strong>{" "}
        <span>
          {waiting.length === 1
            ? first.titleEn
            : `${plural(waiting.length, "clip")} · next: ${first.titleEn}`}
        </span>
      </span>
      <ChevronRight />
    </Link>
  );
}

function Clips({ level }: { level: number }) {
  const [params, setParams] = useSearchParams();
  const rows = useReviewItems("clip");
  const now = useNow(rows);
  const clips = clipsOfLevel(level);
  const types = typesOf(clips);
  const asked = types.find((type) => type === params.get("type"));
  const shown = asked ? clips.filter((clip) => clip.type === asked) : clips;
  const items = new Map(rows?.map((item) => [item.itemKey, item]));
  // Of the level, whatever the filter shows.
  const recommended = clips.find(
    (clip) => clipStatus(items.get(clip.id), now) === null,
  );
  // So that the level's clips play without a connection (docs/listening.md §8).
  useEffect(() => {
    void prefetchClips(recordingsOf(clipsOfLevel(level)));
  }, [level]);
  return (
    <SegmentedTabs
      label="Clip type"
      tabs={[
        { id: "all", label: "All" },
        ...types.map((id) => ({ id, label: TYPES[id].filter })),
      ]}
      value={asked ?? "all"}
      onChange={(type) => {
        setParams(type === "all" ? {} : { type }, { replace: true });
      }}
    >
      {rows === undefined ? (
        <Loading />
      ) : (
        <>
          <div className={styles.listHead}>
            <h2>
              {byId(level).label} · {asked ? TYPES[asked].heading : "All clips"}
            </h2>
            <span>{plural(shown.length, "clip")}</span>
          </div>
          <ul className={styles.list}>
            {shown.map((clip) => (
              <ClipCard
                key={clip.id}
                clip={clip}
                state={clipStatus(items.get(clip.id), now)}
                recommended={clip === recommended}
              />
            ))}
          </ul>
          {shown.length < 3 && (
            <p className={styles.tip}>
              <Headphones />
              <span>
                Practice with replay &amp; {rate(SLOW_RATE)}, or switch on Exam
                conditions inside the player.
              </span>
            </p>
          )}
          <ReviewCard
            level={level}
            waiting={clipsToReview(clips, items, now)}
          />
        </>
      )}
    </SegmentedTabs>
  );
}

export function Hub() {
  const profile = useProfile();
  const navigate = useNavigate();
  const [, setParams] = useSearchParams();
  const [notice, say] = useMessage();
  const level = profile?.hskLevel;
  const highest = profile?.highestUnlockedLevel;
  return (
    <SectionBackground section="listening" hub>
      <ScreenHeader
        backLabel="Back to Home"
        onBack={() => {
          void navigate("/");
        }}
        label="听力 · tīnglì"
        title="Listening"
        trailing={
          level &&
          highest && (
            <LevelPicker
              highestUnlockedLevel={highest}
              value={level}
              onChange={(next) => {
                say(null);
                // The filter may name a type the new level does not have.
                setParams({}, { replace: true });
                void setLevel(next);
              }}
              onLocked={(locked) => {
                say(lockHint(locked, highest));
              }}
            />
          )
        }
      />
      {notice}
      {/* The guard sends away anyone without a level. */}
      {level ? <Clips level={level} /> : <Loading />}
    </SectionBackground>
  );
}
