// Where a talk starts from (docs/talk-to-me.md §4.1): free, about a topic, and
// the two settings.

import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { setLevel, useProfile, useTalkHelp } from "../../data/functions";
import {
  askAgain,
  useKnownSections,
  useNoAnswer,
  useWaking,
  WAKING,
} from "../../data/open";
import { CONTENT_MAX_LEVEL } from "../../lib/config";
import { lockHint } from "../../lib/format";
import { byId } from "../../lib/levels";
import { Button } from "../../ui/Button";
import { Chips } from "../../ui/Chips";
import { useMessage } from "../../ui/focus";
import { LevelPicker } from "../../ui/LevelPicker";
import { Loading } from "../../ui/Loading";
import { NeuralOrb } from "../../ui/NeuralOrb";
import { ScreenHeader } from "../../ui/ScreenHeader";
import { SectionBackground } from "../../ui/SectionBackground";
import { Sheet } from "../../ui/Sheet";
import { useLoaded, WhenRead } from "../../ui/WhenRead";
import { tapCounts } from "../../lib/once";
import { ENGLISH_HELP, englishHelp } from "./englishHelp";
import { finishKept } from "./finish";
import styles from "./start.module.css";
import { forgetTap, tapTalk } from "./tap";
import { topicsOf } from "./topics";
import { useNoNetwork } from "./useNoNetwork";

// The call's address; without a topic the talk is free.
const call = (topic?: string) =>
  topic ? `/talk/live?topic=${encodeURIComponent(topic)}` : "/talk/live";

function Topics({
  level,
  reached,
}: {
  level: number;
  // Asked at each tap: false keeps the learner here.
  reached: () => boolean;
}) {
  const topics = useLoaded(useCallback(() => topicsOf(level), [level]));
  return (
    <>
      <p className={styles.note}>
        {byId(level).label} · Tap one to start talking
      </p>
      <WhenRead value={topics} failure="The topics could not be loaded.">
        {(read) => (
          <ul className={styles.topics}>
            {read.map(({ id, title, hanzi, pinyin, scene }) => (
              <li key={id}>
                <Link
                  to={call(id)}
                  className={styles.topic}
                  onClick={(event) => {
                    if (reached()) tapTalk();
                    else event.preventDefault();
                  }}
                >
                  <span className={styles.title}>{title}</span>{" "}
                  <span lang="zh-CN" className={styles.hanzi}>
                    {hanzi}
                  </span>
                  <span lang="zh-Latn" className={styles.pinyin}>
                    {pinyin}
                  </span>
                  <span className={styles.note}>{scene}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </WhenRead>
    </>
  );
}

function Settings({
  level,
  highestUnlockedLevel,
  help,
  onHelp,
}: {
  level: number;
  highestUnlockedLevel: number;
  help: string;
  onHelp: (picked: string) => void;
}) {
  const [notice, say] = useMessage();
  return (
    <>
      <div className={styles.setting}>
        <h3 className={styles.heading}>HSK level</h3>
        <LevelPicker
          highestUnlockedLevel={highestUnlockedLevel}
          value={level}
          onChange={(next) => {
            say(null);
            void setLevel(next);
          }}
          onLocked={(locked) => {
            say(lockHint(locked, highestUnlockedLevel));
          }}
        />
      </div>
      {notice}
      <h3 className={styles.heading}>English help</h3>
      <div className={styles.helps}>
        <Chips
          label="English help"
          options={ENGLISH_HELP.map(([id, text]) => [id, text] as const)}
          value={help}
          onPick={(picked) => {
            if (picked) onHelp(picked);
          }}
        />
      </div>
      <p className={styles.note}>
        {ENGLISH_HELP.find(([id]) => id === help)?.[2]}
      </p>
    </>
  );
}

// The two ways into a talk, once the server says it can hold one.
function Ways({
  level,
  onTalk,
  onTopics,
}: {
  level: number | null;
  onTalk: () => void;
  onTopics: () => void;
}) {
  const sections = useKnownSections();
  const noAnswer = useNoAnswer();
  const waking = useWaking();
  // Stays from one answer to the next, so that each is read out, and takes the
  // focus from "Try again" as it goes.
  const line = useRef<HTMLParagraphElement>(null);
  // The guard sends away anyone without a level.
  // A server that sleeps is waited for, unless it was closed the last time.
  const asleep = waking && (sections?.includes("talk") ?? true);
  const waiting = !noAnswer && (!level || !sections || asleep);
  const open = !noAnswer && !waiting && sections?.includes("talk");
  const said = noAnswer
    ? "Talk To Me needs a connection."
    : asleep
      ? WAKING
      : !waiting && !open && "Talk To Me is coming soon.";
  const status = (
    <p ref={line} role="status" tabIndex={-1} className={styles.soon}>
      {said}
    </p>
  );
  if (!open)
    return (
      <>
        {status}
        {waiting && <Loading />}
        {noAnswer && (
          <Button
            variant="neutral"
            onClick={() => {
              line.current?.focus();
              askAgain();
            }}
          >
            Try again
          </Button>
        )}
      </>
    );
  return (
    <>
      {status}
      <Button
        onClick={(clicks) => {
          if (tapCounts(clicks)) onTalk();
        }}
      >
        <span className={styles.start}>
          <svg
            aria-hidden="true"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            className={styles.icon}
          >
            <rect x="9" y="2" width="6" height="12" rx="3" />
            <path d="M5 10a7 7 0 0 0 14 0M12 17v4M8 21h8" />
          </svg>
          Start talking
        </span>
      </Button>
      <Button variant="neutral" onClick={onTopics}>
        Give me a topic
      </Button>
    </>
  );
}

export function Start() {
  const profile = useProfile();
  const navigate = useNavigate();
  const [sheet, setSheet] = useState<"topics" | "settings">();
  // Picked on this screen, and so held even where the device refuses to keep it.
  const [picked, setPicked] = useState<string>();
  const [kept, keep] = useTalkHelp();
  const level = profile?.hskLevel
    ? Math.min(profile.hskLevel, CONTENT_MAX_LEVEL)
    : null;
  const close = () => {
    setSheet(undefined);
  };
  const { notice, reached, place, remember } = useNoNetwork();
  const signedIn = profile !== undefined;
  useEffect(() => {
    // Each visit here asks for a tap anew.
    forgetTap();
  }, []);
  useEffect(() => {
    // Once the learner's store is open.
    if (signedIn) void finishKept().catch(() => undefined);
  }, [signedIn]);
  return (
    <SectionBackground section="talk">
      <ScreenHeader
        label="对话 · duìhuà"
        title="Talk To Me"
        backLabel="Back to Home"
        onBack={() => {
          void navigate("/");
        }}
        trailing={
          level && (
            <button
              type="button"
              className={styles.gear}
              aria-label="Conversation settings"
              onClick={() => {
                setSheet("settings");
              }}
            >
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 24 24"
                className={styles.icon}
              >
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 .92-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.08a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51.92H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          )
        }
      />
      <div className={styles.middle}>
        <NeuralOrb size={196} mode="idle" />
        <p className={styles.line}>
          Chat with{" "}
          <span lang="zh-CN" className={styles.name}>
            小雅
          </span>{" "}
          <span lang="zh-Latn" className={styles.reading}>
            (Xiǎoyǎ)
          </span>{" "}
          in Mandarin
        </p>
      </div>
      {notice}
      {/* No box of its own: it is asked for the buttons in it. */}
      <div ref={place} className={styles.ways} onClickCapture={remember}>
        <Ways
          level={level}
          onTalk={() => {
            if (!reached()) return;
            tapTalk();
            void navigate(call());
          }}
          onTopics={() => {
            setSheet("topics");
          }}
        />
      </div>
      {level && sheet === "topics" && (
        <Sheet title="Pick a topic" onClose={close}>
          <Topics
            level={level}
            reached={() => {
              if (reached()) return true;
              close();
              return false;
            }}
          />
        </Sheet>
      )}
      {level && sheet === "settings" && (
        <Sheet title="Settings" onClose={close}>
          <Settings
            level={level}
            highestUnlockedLevel={profile?.highestUnlockedLevel ?? level}
            help={englishHelp(level, picked ?? kept)}
            onHelp={(help) => {
              setPicked(help);
              keep(help).catch(() => undefined);
            }}
          />
        </Sheet>
      )}
    </SectionBackground>
  );
}
