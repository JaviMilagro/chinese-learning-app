// The Listening hub (docs/listening.md §3).

import { Link, useNavigate } from "react-router";
import { setLevel, useProfile } from "../../data/functions";
import { statusTone, toneVariables } from "../../lib/theme";
import { CardLink } from "../../ui/CardLink";
import { ChevronRight } from "../../ui/Chevron";
import { HubHeader } from "../../ui/HubHeader";
import { Loading } from "../../ui/Loading";
import { SectionBackground } from "../../ui/SectionBackground";
import { clipsToReview, type Clip } from "./clips";
import { Check, Headphones, Replay } from "./icons";
import { aheadOf, byKey, isMissed, nextClip, onDevice, reasonOf } from "./next";
import { NextCard } from "./NextCard";
import { TOPICS, topicOf } from "./topics";
import { useFetchAhead, useShelf, type Shelf } from "./useShelf";
import styles from "./hub.module.css";

// The topics the level has, each with how much of it is heard.
function Topics({ shelf }: { shelf: Shelf }) {
  const { clips, rows, finished } = shelf;
  const items = byKey(rows);
  return (
    <section className={styles.topics}>
      <h2>Topics</h2>
      <ul>
        {TOPICS.map((topic) => {
          const of = clips.filter((clip) => topicOf(clip) === topic);
          if (of.length === 0) return null;
          const heard = of.filter((clip) => items.has(clip.id)).length;
          const done =
            heard === of.length &&
            !of.some((clip) => isMissed(clip.id, items, finished));
          return (
            <li key={topic.slug}>
              <Link
                to={`/listening/topic?t=${topic.slug}`}
                className={styles.tile}
                data-done={done || undefined}
              >
                <span className={styles.name}>{topic.name}</span>{" "}
                <span className={styles.count}>
                  {done && <Check />}
                  {heard}/{of.length}
                  <span className={styles.unseen}>
                    {" "}
                    heard{done && ", complete"}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ReviewRow({
  waiting,
}: {
  // The due clips other than the card's, the longest waiting first.
  waiting: readonly Clip[];
}) {
  const [first] = waiting;
  if (!first) return null;
  return (
    <CardLink
      className={styles.review}
      to={`/listening/clip?clip=${first.id}`}
      state={{ review: true }}
      icon={<Replay />}
      tone={statusTone.due}
      title={
        <>
          To review{" "}
          <span className={styles.due} style={toneVariables(statusTone.due)}>
            {waiting.length}
            <span className={styles.unseen}>
              {" "}
              {waiting.length === 1 ? "clip" : "clips"} to review
            </span>
          </span>
        </>
      }
      text={`Next: ${first.titleEn}`}
    />
  );
}

function Offers({ level }: { level: number }) {
  const shelf = useShelf(level);
  useFetchAhead(
    shelf ? aheadOf(shelf.clips, shelf.rows, shelf.finished, shelf.now) : [],
  );
  if (!shelf) return <Loading />;
  const { clips, rows, finished, stored, now } = shelf;
  const next = nextClip(clips, rows, finished, { stored }, now);
  const waiting = clipsToReview(
    clips.filter((clip) => onDevice(stored, clip)),
    byKey(rows),
    now,
  ).filter((clip) => clip !== next);
  return (
    <>
      <NextCard
        label="Next clip"
        clip={next}
        reason={next ? reasonOf(next, clips, rows, finished, now) : ""}
        topic={next && topicOf(next).name}
        from={{}}
      />
      {/* Until a first clip is completed, at any level. */}
      {rows.length === 0 && (
        <p className={styles.note}>
          <Headphones />
          <span>Listen first. The text stays hidden.</span>
        </p>
      )}
      <ReviewRow waiting={waiting} />
      <Topics shelf={shelf} />
      {clips.some((clip) => rows.some((row) => row.itemKey === clip.id)) && (
        <Link to="/listening/heard" className={styles.again}>
          <Headphones />
          <span>Hear again</span>
          <ChevronRight />
        </Link>
      )}
    </>
  );
}

export function Hub() {
  const profile = useProfile();
  const navigate = useNavigate();
  const level = profile?.hskLevel;
  return (
    <SectionBackground section="listening" hub>
      <HubHeader
        label="听力 · tīnglì"
        title="Listening"
        level={level}
        highestUnlockedLevel={profile?.highestUnlockedLevel}
        onLevel={(next) => {
          void setLevel(next);
        }}
        onBack={() => {
          void navigate("/");
        }}
      />
      {/* The guard sends away anyone without a level. */}
      {level ? <Offers key={level} level={level} /> : <Loading />}
    </SectionBackground>
  );
}
