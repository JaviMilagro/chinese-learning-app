// The talk itself (docs/talk-to-me.md §4.2): 小雅, what is said, Mute and End.

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { useProfile, useTalkHelp } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { Loading } from "../../ui/Loading";
import { NeuralOrb } from "../../ui/NeuralOrb";
import { useStale } from "../../ui/Reload";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { useLoaded } from "../../ui/WhenRead";
import { englishHelp } from "./englishHelp";
import styles from "./live.module.css";
import { topicsOf } from "./topics";
import { useTalk, type Phase, type TalkStart } from "./useTalk";

// What the line under the orb says once it is not a matter of who speaks.
const SAYS: Record<Exclude<Phase, "live">, string> = {
  connecting: "Connecting…",
  ended: "The talk has ended.",
  lost: "The connection was lost.",
  full: "No more talks can be started today.",
  failed:
    "Talk To Me could not start. Check your connection and the microphone, then try again.",
};

function Talk({
  onLeave,
  onAgain,
  ...start
}: TalkStart & { onLeave: () => void; onAgain: () => void }) {
  const { level, topicId } = start;
  const { phase, turns, speaking, muted, toggleMute } = useTalk(start);
  // A file of the app could not be fetched: the app offers Reload, and asking
  // again would fail the same way.
  const stale = useStale();
  const topics = useLoaded(useCallback(() => topicsOf(level), [level]));
  const topic =
    topics === "failed" ? undefined : topics?.find(({ id }) => id === topicId);
  const last = useRef<HTMLLIElement>(null);
  useEffect(() => {
    last.current?.scrollIntoView({ block: "nearest" });
  }, [turns]);
  const listening = muted ? "Muted" : "Listening to you";
  const who = speaking ? "小雅 is speaking" : listening;
  const tone = speaking ? "agent" : muted ? "muted" : "user";
  return (
    <>
      <ScreenHeader
        label="Talk To Me · Live"
        labelLang="en"
        title={topic ? topic.title : `小雅 · ${byId(level).label}`}
        backLabel="Back to Talk To Me"
        onBack={onLeave}
      />
      <div className={styles.orb}>
        <NeuralOrb
          size={132}
          mode={
            phase === "live"
              ? tone
              : phase === "connecting"
                ? "thinking"
                : "idle"
          }
        />
        <p role="status" className={styles.status}>
          {phase === "live" ? who : SAYS[phase]}
        </p>
      </div>
      <ol role="log" aria-label="Live conversation" className={styles.turns}>
        {turns.map((turn, at) => (
          <li
            key={at}
            ref={at === turns.length - 1 ? last : undefined}
            className={styles.turn}
            data-speaker={turn.speaker}
          >
            <span className={styles.name}>
              {turn.speaker === "agent" ? "小雅: " : "You: "}
            </span>
            <span lang="zh-CN">{turn.zh}</span>
          </li>
        ))}
      </ol>
      <div className={styles.controls}>
        {phase === "live" || phase === "connecting" ? (
          <>
            <Button
              variant="neutral"
              disabled={phase !== "live"}
              onClick={toggleMute}
            >
              {muted ? "Unmute" : "Mute"}
            </Button>
            <Button
              onClick={(clicks) => {
                if (clicks <= 1) onLeave();
              }}
            >
              End
            </Button>
          </>
        ) : (
          <>
            {((phase === "failed" && !stale) || phase === "lost") && (
              <Button
                onClick={(clicks) => {
                  if (clicks <= 1) onAgain();
                }}
              >
                Try again
              </Button>
            )}
            <Button variant="neutral" onClick={onLeave}>
              Done
            </Button>
          </>
        )}
      </div>
    </>
  );
}

export function Live() {
  const profile = useProfile();
  const [kept] = useTalkHelp();
  const [params] = useSearchParams();
  const leave = useLeave("/talk");
  const [attempt, setAttempt] = useState(0);
  // As they stood when the talk was asked for: a change does not restart it.
  const [start, setStart] = useState<TalkStart>();
  if (!start && profile?.hskLevel && kept !== undefined) {
    const level = Math.min(profile.hskLevel, CONTENT_MAX_LEVEL);
    setStart({
      level,
      topicId: params.get("topic"),
      englishHelp: englishHelp(level, kept),
    });
  }
  return (
    <SectionBackground section="talk">
      {start ? (
        <Talk
          key={attempt}
          {...start}
          onLeave={leave}
          onAgain={() => {
            setAttempt(attempt + 1);
          }}
        />
      ) : (
        <Loading />
      )}
    </SectionBackground>
  );
}
