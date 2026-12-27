// The talk itself (docs/talk-to-me.md §4.2): 小雅, what is said, Mute and End.

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Navigate, useSearchParams } from "react-router";
import { useProfile, useTalkHelp } from "../../data/functions";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { MIC_SAID, type MicTrouble } from "../../lib/microphone";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { Disclosure } from "../../ui/Disclosure";
import { Loading } from "../../ui/Loading";
import { NeuralOrb } from "../../ui/NeuralOrb";
import { useStale } from "../../ui/Reload";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { useLeave } from "../../ui/useLeave";
import { useLoaded } from "../../ui/WhenRead";
import { englishHelp } from "./englishHelp";
import { Feedback } from "./Feedback";
import { Help } from "./Help";
import styles from "./live.module.css";
import { forgetTap, wasTapped } from "./tap";
import { topicsOf } from "./topics";
import { useTalk, type Phase, type TalkStart } from "./useTalk";

// What the line under the orb says once it is not a matter of who speaks.
const SAYS: Record<Exclude<Phase, "live" | "ended" | "lost">, string> = {
  ...MIC_SAID,
  connecting: "Connecting…",
  full: "No more talks can be started today.",
  failed:
    "Talk To Me could not start. Check your connection and the microphone, then try again.",
};

const isMic = (phase: Phase): phase is MicTrouble => phase in MIC_SAID;

function Talk({
  onLeave,
  onAgain,
  title,
  ...start
}: TalkStart & {
  title: string;
  onLeave: () => void;
  onAgain: () => void;
}) {
  const {
    phase,
    turns,
    speaking,
    muted,
    end,
    feedback,
    toggleMute,
    help,
    toggleHelp,
  } = useTalk(start);
  // A file of the app could not be fetched: the app offers Reload, and asking
  // again would fail the same way.
  const stale = useStale();
  const helpId = useId();
  // 小雅 offers no English where none was chosen.
  const offersHelp = start.englishHelp !== "none";
  // The newest turn in view. Only the list moves: the page stays put.
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [turns, help]);
  // Muted is said over who speaks: it is what the learner can change.
  const listening = speaking ? "小雅 is speaking" : "Listening to you";
  const who = muted ? "Muted" : listening;
  const tone = speaking ? "agent" : muted ? "muted" : "user";
  if (phase === "ended" || phase === "lost")
    return (
      <Feedback
        about={title}
        lost={phase === "lost"}
        ask={feedback}
        onAgain={onAgain}
        onLeave={onLeave}
      />
    );
  return (
    <div className={styles.screen}>
      <ScreenHeader
        label="Talk To Me · Live"
        labelLang="en"
        title={title}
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
                : isMic(phase)
                  ? "sleeping"
                  : "idle"
          }
        />
        <p role="status" className={styles.status}>
          {phase === "live" ? who : SAYS[phase]}
        </p>
        {isMic(phase) && (
          <p className={styles.privacy}>No microphone audio is stored.</p>
        )}
      </div>
      <ol
        ref={list}
        role="log"
        aria-label="Live conversation"
        className={styles.turns}
      >
        {turns.map((turn, at) => (
          <Fragment key={at}>
            <li className={styles.turn} data-speaker={turn.speaker}>
              <span className={styles.name}>
                {turn.speaker === "agent" ? "小雅: " : "You: "}
              </span>
              <span lang="zh-CN">{turn.zh}</span>
            </li>
            {turn.tip && (
              <li key={turn.tip.id} className={styles.tip}>
                <Disclosure
                  label={
                    <>
                      Tip: <span lang="zh-CN">{turn.tip.zh}</span>
                      {turn.tip.pinyin && (
                        <>
                          {" "}
                          <span lang="zh-Latn">({turn.tip.pinyin})</span>
                        </>
                      )}
                    </>
                  }
                >
                  <p className={styles.note}>{turn.tip.note}</p>
                </Disclosure>
              </li>
            )}
          </Fragment>
        ))}
      </ol>
      {offersHelp && phase === "live" && help.open && (
        <Help id={helpId} found={help.found} />
      )}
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
            {offersHelp && (
              // Its own, for aria-expanded, which ui/Button does not take.
              <button
                type="button"
                className={styles.stuck}
                disabled={phase !== "live"}
                aria-expanded={help.open}
                aria-controls={help.open ? helpId : undefined}
                onClick={({ detail }) => {
                  if (detail <= 1) toggleHelp();
                }}
              >
                {help.open ? "Hide help" : "I'm stuck"}
              </button>
            )}
            <Button
              onClick={(clicks) => {
                if (clicks > 1) return;
                // Not yet connected, there is no talk to tell of.
                if (phase === "live") end();
                else onLeave();
              }}
            >
              End
            </Button>
          </>
        ) : (
          <>
            {((phase === "failed" && !stale) || isMic(phase)) && (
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
    </div>
  );
}

export function Live() {
  const [tapped] = useState(wasTapped);
  // Used up: wherever the learner goes from here, the way back starts no talk.
  // The state above is already read where an effect is run twice.
  useEffect(() => forgetTap, []);
  return tapped ? <Call /> : <Navigate to="/talk" replace />;
}

function Call() {
  const profile = useProfile();
  const [kept] = useTalkHelp();
  const [params] = useSearchParams();
  const leave = useLeave("/talk");
  const [attempt, setAttempt] = useState(0);
  // As they stood when the talk was asked for: a change does not restart it.
  const [start, setStart] = useState<TalkStart>();
  const level = profile?.hskLevel
    ? Math.min(profile.hskLevel, CONTENT_MAX_LEVEL)
    : undefined;
  const topics = useLoaded(
    useCallback(
      () => (level ? topicsOf(level) : Promise.resolve(undefined)),
      [level],
    ),
  );
  // The kept English help is read with the profile, which gives the level.
  if (!start && level && topics !== undefined) {
    const asked = params.get("topic");
    // A topic that is not the level's is a free chat (talk-to-me.md §4.1). With
    // no list to look in, the server is the one to say.
    const known = topics === "failed" || topics.some(({ id }) => id === asked);
    setStart({
      level,
      topicId: known ? asked : null,
      englishHelp: englishHelp(level, kept),
    });
  }
  const topic =
    topics === "failed"
      ? undefined
      : topics?.find(({ id }) => id === start?.topicId);
  return (
    <SectionBackground section="talk">
      {start ? (
        <Talk
          key={attempt}
          {...start}
          title={
            topic
              ? `${topic.title} · ${topic.hanzi}`
              : `小雅 · ${byId(start.level).label}`
          }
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
