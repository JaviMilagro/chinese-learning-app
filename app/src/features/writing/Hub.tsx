// The Writing launcher (docs/writing.md §4).

import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { setLevel, useProfile, useReviewItems } from "../../data/functions";
import { lockHint } from "../../lib/format";
import { byId } from "../../lib/levels";
import { statusTone, toneVariables } from "../../lib/theme";
import { CardLink } from "../../ui/CardLink";
import { Button } from "../../ui/Button";
import { Chips } from "../../ui/Chips";
import { useMessage } from "../../ui/focus";
import { LevelPicker } from "../../ui/LevelPicker";
import { Loading } from "../../ui/Loading";
import { MiZiGrid } from "../../ui/MiZiGrid";
import { Replay } from "../../ui/Replay";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import tag from "../../ui/Tag.module.css";
import { useNow } from "../../ui/useNow";
import choose from "./choose.module.css";
import { cardsOf } from "./cards";
import styles from "./hub.module.css";
import { mistakes, pickSession, practiseAddress, SIZES } from "./session";

// docs/writing.md §7: the character each level shows.
const PREVIEW: Record<number, string> = { 1: "学", 2: "比", 3: "选" };

function pool(level: number): string {
  const all = String(cardsOf(level).length);
  if (level === 1) return `Starter ${all} (shared with HSK 2)`;
  if (level === 2) return `${all} handwriting characters (HSK 1–2 list)`;
  const added = String(byId(level).handwritingCharacters);
  return `${all} handwriting characters (${added} new at ${byId(level).label})`;
}

function Cards({ level }: { level: number }) {
  const items = useReviewItems("character");
  const navigate = useNavigate();
  const now = useNow(items);
  const [size, setSize] = useState<number>(SIZES[0]);
  if (items === undefined) return <Loading />;
  const missed = mistakes(level, items, now);
  return (
    <>
      <section className={styles.quick}>
        <div className={styles.head}>
          <MiZiGrid className={styles.preview}>
            <text x="62" y="64" lang="zh-CN">
              {PREVIEW[level]}
            </text>
          </MiZiGrid>
          <div className={styles.words}>
            <h2>Quick handwriting</h2>
            <p>{pool(level)}</p>
          </div>
        </div>
        <div className={styles.sizes}>
          <span aria-hidden="true">How many characters?</span>
          <Chips
            label="How many characters?"
            options={SIZES.map((n) => [String(n), String(n)] as const)}
            value={String(size)}
            onPick={(n) => {
              setSize(Number(n));
            }}
          />
        </div>
        <Button
          onClick={(clicks) => {
            // A second click would open the session twice.
            if (clicks < 2)
              void navigate(
                practiseAddress(pickSession(level, size, items, new Date())),
              );
          }}
        >
          {level === 1 ? "Start tracing" : "Start writing"}
        </Button>
      </section>
      <Link to="/writing/choose" className={choose.link}>
        Choose characters, radicals &amp; look-alikes
      </Link>
      <CardLink
        to="/writing/review"
        icon={<Replay />}
        tone={statusTone.mistake}
        title="Review mistakes"
        text={
          missed.length > 0
            ? "Characters you missed in Recall return here"
            : "No mistakes to review"
        }
        trailing={
          missed.length > 0 && (
            <span
              className={tag.tone}
              style={toneVariables(statusTone.mistake)}
            >
              {missed.length} to review
            </span>
          )
        }
      />
    </>
  );
}

export function Hub() {
  const profile = useProfile();
  const navigate = useNavigate();
  const [notice, say] = useMessage();
  const level = profile?.hskLevel;
  const highest = profile?.highestUnlockedLevel;

  return (
    <SectionBackground section="writing">
      <ScreenHeader
        backLabel="Back to Home"
        onBack={() => {
          void navigate("/");
        }}
        label="写作 · xiězuò"
        title="Writing"
        trailing={
          level &&
          highest && (
            <LevelPicker
              highestUnlockedLevel={highest}
              value={level}
              onChange={(next) => {
                say(null);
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
      {level ? <Cards level={level} /> : <Loading />}
    </SectionBackground>
  );
}
