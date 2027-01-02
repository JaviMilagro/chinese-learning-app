// The talk itself (docs/talk-to-me.md §4.2): 小雅, what is said with its pinyin,
// Mute and End.

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Navigate, useSearchParams } from "react-router";
import { useProfile, useTalkHelp, useTalkPinyin } from "../../data/functions";
import { useWaking, WAKING } from "../../data/open";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { duration } from "../../lib/format";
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
import { tapCounts } from "../../lib/once";
import { englishHelp } from "./englishHelp";
import { Feedback } from "./Feedback";
import { Help } from "./Help";
import { opensAgain } from "./opens";
import { Starters } from "./Starters";
import styles from "./live.module.css";
import { forgetTap, wasTapped } from "./tap";
import {
  openerOf,
  startersOf,
  topicsOf,
  type Line,
  type Starter,
} from "./topics";
import { splitTurn } from "./splitLine";
import { usePinyin } from "./usePinyin";
import { useNoNetwork } from "./useNoNetwork";
import { useElapsed } from "./useElapsed";
import { useTalk, type Phase, type TalkStart } from "./useTalk";

// Said over everything else: nothing below is true of a talk that is cut off.
const CUT_OFF = { away: "Reconnecting…", lost: "The connection is lost" };

// What the line under the orb says once it is not a matter of who speaks.
const SAYS: Record<Exclude<Phase, "live" | "ended" | "lost">, string> = {
  ...MIC_SAID,
  asking: "Allow the microphone to start",
  connecting: "Connecting…",
  full: "No more talks can be started today.",
  closed: "Talk To Me is not available now.",
  failed: "Talk To Me could not start. Check your connection, then try again.",
};

// A cap with no time to give: the seconds are held for a talk that may still
// use them, this learner's or another's.
const HELD = "No talk can be started just now. Try again later.";

const isMic = (phase: Phase): phase is MicTrouble => phase in MIC_SAID;

// An opened tip's note into view: the last one opens below the list's edge. The
// press opens it first, and it is drawn by the next frame.
function reveals(tip: HTMLLIElement) {
  let frame = 0;
  const reveal = () => {
    frame = requestAnimationFrame(() => {
      tip.scrollIntoView({ block: "nearest" });
    });
  };
  tip.addEventListener("click", reveal);
  return () => {
    cancelAnimationFrame(frame);
    tip.removeEventListener("click", reveal);
  };
}

function Talk({
  onLeave,
  onAgain,
  title,
  subline,
  topical,
  content,
  starters,
  withPinyin,
  ...start
}: TalkStart & {
  // Whether pinyin shows until the learner picks.
  withPinyin: boolean;
  title: string;
  // Above the title, before the running time, and its language.
  subline: { text: string; lang: string };
  // Whether the title names a topic.
  topical: boolean;
  // The lines whose pinyin the content has.
  content: readonly Line[];
  // None in a talk about a topic.
  starters: readonly Starter[];
  onLeave: () => void;
  onAgain: () => void;
}) {
  const {
    phase,
    turns,
    speaking,
    muted,
    link,
    session,
    ending,
    quiet,
    resetsAt,
    end,
    feedback,
    toggleMute,
    help,
    toggleHelp,
    taken,
    unsent,
    pickStarter,
  } = useTalk(start);
  const [kept, keep] = useTalkPinyin();
  const waking = useWaking();
  // Picked in this talk, and so held even where the device refuses to keep it.
  const [picked, setPicked] = useState<"on" | "off">();
  // Where the starters' order stands.
  const [at, setAt] = useState(0);
  const nextStarter = useCallback(() => {
    setAt((now) => now + 1);
  }, []);
  const shown = (picked ?? kept ?? (withPinyin ? "on" : "off")) === "on";
  const pinyin = usePinyin(session, turns, shown, content);
  // A file of the app could not be fetched: the app offers Reload, and asking
  // again would fail the same way.
  const stale = useStale();
  const helpId = useId();
  // 小雅 offers no English where none was chosen.
  const offersHelp = start.englishHelp !== "none";
  // The newest turn in view. Only the list moves: the page stays put.
  const list = useRef<HTMLOListElement>(null);
  const elapsed = useElapsed(phase === "live");
  // Only before the learner's first words of the talk, or a starter taken, and
  // only while 小雅 waits. Not beside the help drawer: both want the same room.
  const offering =
    phase === "live" &&
    !speaking &&
    !muted &&
    !taken &&
    turns.length > 0 &&
    turns.every(({ speaker }) => speaker === "agent") &&
    starters.length > 0 &&
    !help.open;
  // The warning for a silent learner, in place of "Listening to you".
  const warn = quiet && !speaking && link === "here";
  // Whether the learner stands at the end of the list, and not further back.
  const atEnd = useRef(true);
  // Where it stood when last looked at.
  const top = useRef(0);
  const follow = useCallback(() => {
    if (!list.current) return;
    list.current.scrollTop = list.current.scrollHeight;
    atEnd.current = true;
    top.current = list.current.scrollTop;
  }, []);
  // A new turn is followed wherever the learner is. A tip, a correction,
  // pinyin and the help drawer also change what fits: no jump for one reading
  // back.
  const newest = useRef(0);
  useEffect(() => {
    const last = turns.at(-1)?.id ?? 0;
    if (last > newest.current || atEnd.current) follow();
    newest.current = Math.max(newest.current, last);
  }, [
    turns,
    shown,
    pinyin.answers,
    help,
    offering,
    ending,
    warn,
    unsent,
    follow,
  ]);
  // Muted is said over who speaks: it is what the learner can change.
  // A starter that has the focus goes out of sight with the link: the focus
  // moves to the conversation, as when one is taken.
  useLayoutEffect(() => {
    if (document.activeElement?.closest(`.${String(styles.away)}`))
      list.current?.focus();
  }, [link]);
  const listening = speaking ? "小雅 is speaking" : "Listening to you";
  const stillThere = muted ? "You are muted." : "Still there?";
  const inTalk = warn
    ? `${stillThere} Ends in 30 seconds`
    : muted
      ? "Muted"
      : listening;
  const who = link === "here" ? inTalk : CUT_OFF[link];
  const heard = speaking ? "agent" : muted ? "muted" : "user";
  const tone = link === "here" ? heard : "sleeping";
  // Nothing tapped gets through then. What invites a tap keeps its room.
  const away = link === "here" ? "" : String(styles.away);
  // Whether a talk is under way, or about to be.
  const starting = phase === "asking" || phase === "connecting";
  const running = starting || phase === "live";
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
    <div
      className={`${String(styles.screen)} ${topical ? String(styles.topical) : ""}`}
    >
      <ScreenHeader
        label={
          phase === "live"
            ? `${subline.text} · ${duration(elapsed)}`
            : subline.text
        }
        labelLang={subline.lang}
        title={title}
        backLabel="Back to Talk To Me"
        onBack={onLeave}
        trailing={
          running && (
            <button
              type="button"
              className={styles.toggle}
              aria-pressed={shown}
              onClick={() => {
                const next = shown ? "off" : "on";
                setPicked(next);
                keep(next).catch(() => undefined);
              }}
            >
              Pinyin
            </button>
          )
        }
      />
      <div className={styles.orb}>
        <NeuralOrb
          size={132}
          mode={
            phase === "live"
              ? tone
              : starting
                ? "thinking"
                : isMic(phase)
                  ? "sleeping"
                  : "idle"
          }
        />
        <p className={styles.status}>
          <span role="status">
            {phase === "live"
              ? who
              : phase === "full"
                ? resetsAt
                  ? `${SAYS.full} ${opensAgain(resetsAt)}`
                  : HELD
                : waking && (phase === "connecting" || phase === "asking")
                  ? WAKING
                  : SAYS[phase]}
          </span>
          {/* Read once: it is apart from who speaks, which changes. */}
          <span aria-live="polite">
            {phase === "live" && ending && !warn && " · ends soon"}
          </span>
        </p>
        {isMic(phase) && (
          <p className={styles.privacy}>No microphone audio is stored.</p>
        )}
      </div>
      <div className={styles.middle}>
        <ol
          ref={list}
          onScroll={({ currentTarget: at }) => {
            // Only a move up leaves the end: the report of our own scroll may
            // come once the list has grown again.
            if (at.scrollHeight - at.scrollTop - at.clientHeight < 2)
              atEnd.current = true;
            else if (at.scrollTop < top.current) atEnd.current = false;
            top.current = at.scrollTop;
          }}
          role="log"
          aria-label="Live conversation"
          // Where the focus goes from a starter that has been taken.
          tabIndex={-1}
          className={styles.turns}
        >
          {turns.map((turn) => {
            const line = splitTurn(turn);
            const reading = pinyin.of(turn);
            return (
              <Fragment key={turn.id}>
                <li className={styles.turn} data-speaker={turn.speaker}>
                  <span className={styles.name}>
                    {turn.speaker === "agent" ? "小雅: " : "You: "}
                  </span>
                  <span lang="zh-CN">{line.zh}</span>
                  {reading && (
                    <span lang="zh-Latn" className={styles.pinyin}>
                      {reading}
                    </span>
                  )}
                  {line.english && (
                    <span className={styles.gloss}>{line.english}</span>
                  )}
                </li>
                {turn.tip && (
                  <li key={turn.tip.id} className={styles.tip} ref={reveals}>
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
            );
          })}
        </ol>
        {offersHelp && help.open && <Help id={helpId} found={help.found} />}
        {offering && (
          <Starters
            className={away}
            starters={starters}
            at={at}
            onNext={nextStarter}
            held={unsent}
            withPinyin={shown}
            onPick={(question) => {
              if (pickStarter(question)) list.current?.focus();
            }}
          />
        )}
      </div>
      {unsent && offering && (
        <p role="alert" className={`${String(styles.privacy)} ${away}`}>
          The question did not reach 小雅. Tap it to try again.
        </p>
      )}
      {help.unanswered && (
        <p role="alert" className={`${String(styles.privacy)} ${away}`}>
          小雅 did not answer. Tap “I'm stuck” to try again.
        </p>
      )}
      <div className={styles.controls}>
        {running ? (
          <>
            <Button
              variant="neutral"
              disabled={phase !== "live"}
              onClick={toggleMute}
            >
              {muted ? "Unmute" : "Mute"}
            </Button>
            {offersHelp && (
              <Button
                variant="neutral"
                disabled={phase !== "live"}
                expanded={help.open}
                controls={help.open ? helpId : undefined}
                // Hiding it asks nothing of 小雅.
                unavailable={Boolean(away) && !help.open}
                onClick={(clicks) => {
                  if (clicks <= 1 && (!away || help.open)) toggleHelp();
                }}
              >
                {help.open ? "Hide help" : "I'm stuck"}
              </Button>
            )}
            <Button
              onClick={(clicks) => {
                if (!tapCounts(clicks)) return;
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
                  if (tapCounts(clicks)) onAgain();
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
  const { notice, reached, place, remember } = useNoNetwork();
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
  const opener = useLoaded(
    useCallback(
      () => (level ? openerOf(level) : Promise.resolve(undefined)),
      [level],
    ),
  );
  const starters = useLoaded(
    useCallback(
      () => (level ? startersOf(level) : Promise.resolve(undefined)),
      [level],
    ),
  );
  const [content, setContent] = useState<readonly Line[]>();
  // The kept English help is read with the profile, which gives the level.
  if (
    !start &&
    level &&
    topics !== undefined &&
    opener !== undefined &&
    starters !== undefined
  ) {
    const asked = params.get("topic");
    // A topic that is not the level's is a free chat (talk-to-me.md §4.1). With
    // no list to look in, the server is the one to say.
    const known = topics === "failed" || topics.some(({ id }) => id === asked);
    setStart({
      level,
      topicId: known ? asked : null,
      englishHelp: englishHelp(level, kept),
    });
    // Fixed with the talk, so that the same list stands through it.
    const about =
      topics === "failed" ? undefined : topics.find(({ id }) => id === asked);
    const first =
      about?.firstMessage ?? (opener === "failed" ? undefined : opener);
    setContent(first ? [first] : []);
  }
  const topic =
    topics === "failed"
      ? undefined
      : topics?.find(({ id }) => id === start?.topicId);
  return (
    <SectionBackground section="talk">
      {/* No box of its own: it is asked for the buttons in it. */}
      <div ref={place} className={styles.whole} onClickCapture={remember}>
        {start && content ? (
          <Talk
            key={attempt}
            {...start}
            content={content}
            starters={
              start.topicId === null && starters !== "failed"
                ? (starters ?? [])
                : []
            }
            // Up to HSK 4, by the learner's own level (talk-to-me.md §5.1).
            withPinyin={(profile?.hskLevel ?? 1) <= 4}
            title={
              topic
                ? `${topic.title} · ${topic.hanzi}`
                : `小雅 · ${byId(start.level).label}`
            }
            // A topic's pinyin and level would give the header a second row.
            subline={
              topic
                ? { text: "Talk To Me", lang: "en" }
                : { text: "Xiǎoyǎ", lang: "zh-Latn" }
            }
            topical={Boolean(topic)}
            onLeave={leave}
            onAgain={() => {
              if (reached()) setAttempt(attempt + 1);
            }}
          />
        ) : (
          <Loading />
        )}
      </div>
      {notice}
    </SectionBackground>
  );
}
